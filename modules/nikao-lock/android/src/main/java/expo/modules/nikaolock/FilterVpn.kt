package expo.modules.nikaolock

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.nio.ByteBuffer
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/**
 * Nikao's own DNS filter, as a local VPN (no Cloudflare app needed). Only DNS goes
 * into the tunnel: the VPN claims a private DNS server address and routes just
 * that /32, so all other traffic flows normally. Each query is checked against the
 * policy (blocked → 0.0.0.0 / NXDOMAIN; SafeSearch hosts → rewritten to the safe
 * host), and the rest is forwarded over DoH to the upstream (Cloudflare Family by
 * default) so the network operator sees nothing.
 */
class FilterVpn : VpnService(), Runnable {
  companion object {
    private const val ADDR = "10.111.222.1"
    private const val DNS = "10.111.222.2"
    @Volatile var running = false; private set
    @Volatile private var instance: FilterVpn? = null

    fun start(ctx: Context) = ctx.startService(Intent(ctx, FilterVpn::class.java))
    fun stop(ctx: Context) {
      instance?.shutdown()
      ctx.stopService(Intent(ctx, FilterVpn::class.java))
    }
  }

  private var tun: ParcelFileDescriptor? = null
  private var thread: Thread? = null
  private val pool = Executors.newFixedThreadPool(8)

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (thread?.isAlive != true) {
      Policy.loadQuick(this)
      tun = Builder()
        .setSession("Nikao filter")
        .addAddress(ADDR, 32)
        .addDnsServer(DNS)
        .addRoute(DNS, 32)
        .setBlocking(true)
        .apply { try { addDisallowedApplication(packageName) } catch (_: Exception) {} }
        .establish()
      if (tun == null) return START_NOT_STICKY // consent revoked; app will ask again
      instance = this
      running = true
      thread = Thread(this, "nikao-dns").also { it.start() }
    }
    return START_STICKY
  }

  override fun onRevoke() {
    // Another VPN took over or the user turned us off. The accessibility service
    // blocks VPN apps and (in strict mode) the VPN settings, so this is rare. The partner hears of it.
    Tamper.flag(this, "vpn_off", true, "VPN revoked")
    shutdown()
    super.onRevoke()
  }

  override fun onDestroy() {
    shutdown()
    super.onDestroy()
  }

  private fun shutdown() {
    running = false
    instance = null
    thread?.interrupt()
    try { tun?.close() } catch (_: Exception) {}
    tun = null
  }

  override fun run() {
    val fd = tun?.fileDescriptor ?: return
    Policy.load(this) // off the main thread; the tunnel is already up
    val input = FileInputStream(fd)
    val output = FileOutputStream(fd)
    val buf = ByteArray(32767)
    try {
      while (!Thread.interrupted()) {
        val n = input.read(buf)
        if (n <= 0) continue
        val pkt = buf.copyOf(n)
        // IPv4 + UDP to port 53 only; everything else never reaches this tunnel.
        if ((pkt[0].toInt() shr 4) != 4 || pkt[9].toInt() != 17) continue
        val ihl = (pkt[0].toInt() and 0xF) * 4
        if (n < ihl + 8 + 12 || u16(pkt, ihl + 2) != 53) continue
        val query = pkt.copyOfRange(ihl + 8, n)
        Tamper.check(this) // throttled; keeps state checks and the heartbeat going while the blocker is off
        pool.execute {
          val answer = try { Dns.answer(this, query) } catch (e: Exception) { null } ?: return@execute
          val reply = ipUdpReply(pkt, ihl, answer)
          synchronized(output) { try { output.write(reply) } catch (_: Exception) {} }
        }
      }
    } catch (_: Exception) {
    } finally {
      running = false
    }
  }

  /** Raw upstream exchange used by Dns: DoH first, plain UDP (protected socket) as fallback. */
  fun exchange(query: ByteArray): ByteArray {
    try {
      val c = URL(Policy.upstreamDoh).openConnection() as HttpURLConnection
      c.requestMethod = "POST"
      c.connectTimeout = 4000
      c.readTimeout = 4000
      c.doOutput = true
      c.setRequestProperty("Content-Type", "application/dns-message")
      c.setRequestProperty("Accept", "application/dns-message")
      c.outputStream.use { it.write(query) }
      if (c.responseCode == 200) return c.inputStream.use { it.readBytes() }
    } catch (_: Exception) {}
    DatagramSocket().use { s ->
      protect(s)
      s.soTimeout = 4000
      s.send(DatagramPacket(query, query.size, InetAddress.getByName(Policy.upstreamIp), 53))
      val r = ByteArray(4096)
      val p = DatagramPacket(r, r.size)
      s.receive(p)
      return r.copyOf(p.length)
    }
  }

  private fun ipUdpReply(req: ByteArray, ihl: Int, payload: ByteArray): ByteArray {
    val total = 20 + 8 + payload.size
    val b = ByteBuffer.allocate(total)
    b.put(0x45).put(0).putShort(total.toShort()).putShort(0).putShort(0x4000).put(64).put(17).putShort(0)
    b.put(req, 16, 4) // src = original dst (our DNS address)
    b.put(req, 12, 4) // dst = original src
    b.putShort(53).put(req, ihl, 2).putShort((8 + payload.size).toShort()).putShort(0) // UDP checksum optional on IPv4
    b.put(payload)
    val out = b.array()
    val sum = checksum(out, 0, 20)
    out[10] = (sum shr 8).toByte(); out[11] = sum.toByte()
    return out
  }

  private fun checksum(a: ByteArray, off: Int, len: Int): Int {
    var s = 0
    var i = off
    while (i < off + len) { s += u16(a, i); i += 2 }
    while (s shr 16 != 0) s = (s and 0xFFFF) + (s shr 16)
    return s.inv() and 0xFFFF
  }
}

internal fun u16(a: ByteArray, i: Int) = ((a[i].toInt() and 0xFF) shl 8) or (a[i + 1].toInt() and 0xFF)

/** Minimal DNS message handling: enough to read the question and build answers. */
object Dns {
  fun answer(vpn: FilterVpn, q: ByteArray): ByteArray? {
    val (name, qEnd) = readName(q, 12)
    val qtype = u16(q, qEnd)
    val host = name.lowercase()
    val now = System.currentTimeMillis()
    Policy.load(vpn)
    // Allowance rules only; skip the usage read (it touches prefs) on every query otherwise.
    val usage = if (Policy.rules.any { it.limitMin > 0 }) Policy.ruleUsage(Tracker.appMinutes(vpn)) else emptyMap()
    Policy.matchDomain(host, now, usage)?.let { return blocked(q, qEnd + 4, qtype) }
    if ((qtype == 1 || qtype == 28) && PageCheck.watched(host)) when (PageCheck.verdict(host)) {
      true -> return blocked(q, qEnd + 4, qtype)
      null -> return blocked(q, qEnd + 4, qtype, ttl = 5) // still checking: ask again in 5 s
      false -> {}
    }
    Policy.safe[host]?.let { safeHost ->
      val up = vpn.exchange(query(safeHost, qtype))
      return withAnswers(q, qEnd + 4, records(up).filter { it.first == 1 || it.first == 28 })
    }
    return vpn.exchange(q)
  }

  fun readName(m: ByteArray, start: Int): Pair<String, Int> {
    val parts = mutableListOf<String>()
    var i = start
    var end = -1
    var hops = 0
    while (true) {
      val len = m[i].toInt() and 0xFF
      if (len == 0) { i++; break }
      if (len and 0xC0 == 0xC0) {
        if (end < 0) end = i + 2
        i = ((len and 0x3F) shl 8) or (m[i + 1].toInt() and 0xFF)
        if (++hops > 20) break
        continue
      }
      parts += String(m, i + 1, len, Charsets.US_ASCII)
      i += len + 1
    }
    return parts.joinToString(".") to (if (end >= 0) end else i)
  }

  private fun header(q: ByteArray, qLen: Int, rcode: Int, answers: Int): ByteBuffer {
    val b = ByteBuffer.allocate(qLen + 512 * maxOf(answers, 1))
    b.put(q, 0, 2)
    val rd = q[2].toInt() and 0x01
    b.put((0x80 or rd).toByte()).put((0x80 or rcode).toByte()) // QR, RD, RA, rcode
    b.putShort(1).putShort(answers.toShort()).putShort(0).putShort(0)
    b.put(q, 12, qLen - 12)
    return b
  }

  /** A → 0.0.0.0, AAAA → ::, anything else → NXDOMAIN. */
  private fun blocked(q: ByteArray, qLen: Int, qtype: Int, ttl: Int = 60): ByteArray = when (qtype) {
    1 -> withAnswers(q, qLen, listOf(1 to ByteArray(4)), ttl)
    28 -> withAnswers(q, qLen, listOf(28 to ByteArray(16)), ttl)
    else -> header(q, qLen, 3, 0).let { it.array().copyOf(it.position()) }
  }

  private fun withAnswers(q: ByteArray, qLen: Int, recs: List<Pair<Int, ByteArray>>, ttl: Int = 60): ByteArray {
    val b = header(q, qLen, 0, recs.size)
    for ((type, data) in recs) {
      b.putShort(0xC00C.toShort()).putShort(type.toShort()).putShort(1).putInt(ttl).putShort(data.size.toShort()).put(data)
    }
    return b.array().copyOf(b.position())
  }

  private fun query(host: String, qtype: Int): ByteArray {
    val b = ByteBuffer.allocate(18 + host.length + 2)
    b.putShort((Math.random() * 65535).toInt().toShort()).putShort(0x0100).putShort(1).putShort(0).putShort(0).putShort(0)
    for (label in host.split('.')) { b.put(label.length.toByte()).put(label.toByteArray(Charsets.US_ASCII)) }
    b.put(0).putShort(qtype.toShort()).putShort(1)
    return b.array().copyOf(b.position())
  }

  /** (type, rdata) of each answer record. */
  private fun records(m: ByteArray): List<Pair<Int, ByteArray>> {
    val out = mutableListOf<Pair<Int, ByteArray>>()
    var i = readName(m, 12).second + 4
    repeat(u16(m, 6)) {
      i = readName(m, i).second
      val type = u16(m, i)
      val len = u16(m, i + 8)
      out += type to m.copyOfRange(i + 10, i + 10 + len)
      i += 10 + len
    }
    return out
  }
}

/**
 * Free-host page check. Ads link to new addresses on free hosts (abc123.vercel.app), which no
 * list knows. Before such a subdomain resolves, the phone gets its home page and runs pageHit()
 * on the raw HTML. The request comes from the phone itself (Nikao is outside its own VPN), so
 * the site sees a real phone on a real network, not a data center.
 * Limits: DNS has only the host, so a clean home page with a bad path passes; a page that shows
 * its words only to traffic from Instagram passes.
 */
object PageCheck {
  private const val WAIT_MS = 2_500L
  private const val UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"
  // ponytail: in memory, so verdicts go when the VPN restarts; persist them if the first-visit wait shows up.
  // host → (explicit, when): explicit stays; clean is checked again after [CLEAN_MS] (a site can change its page).
  private val verdicts = ConcurrentHashMap<String, Pair<Boolean, Long>>()
  private const val CLEAN_MS = 3_600_000L
  private val pending = ConcurrentHashMap<String, Future<Boolean?>>()
  private val pool = Executors.newFixedThreadPool(4)

  fun watched(host: String) = Policy.pageWords != null && !domainIn(host, Policy.allowDomains) && Policy.pageHosts.any { host.endsWith(".$it") }

  /** true = explicit, false = clean or not reachable, null = still checking after [WAIT_MS]. */
  fun verdict(host: String): Boolean? {
    verdicts[host]?.let { (bad, at) -> if (bad || System.currentTimeMillis() - at < CLEAN_MS) return bad }
    val f = pending.computeIfAbsent(host) { pool.submit(Callable { fetch(host)?.let { html -> Policy.pageWords?.let { pageHit(html, it, Policy.pageMin) } != null } }) }
    val v = try { f.get(WAIT_MS, TimeUnit.MILLISECONDS) } catch (_: TimeoutException) { return null } catch (_: Exception) { null }
    pending.remove(host, f)
    if (v != null) { if (verdicts.size > 5_000) verdicts.clear(); verdicts[host] = v to System.currentTimeMillis() }
    return v ?: false // not reachable: the page can't load either, and the next query checks again
  }

  /** The home page's HTML (first 512 KB); null for an error page or an unreachable site (not stored: checked again next time). */
  private fun fetch(host: String): String? = try {
    val c = URL("https://$host/").openConnection() as HttpURLConnection
    c.connectTimeout = 4000
    c.readTimeout = 4000
    c.setRequestProperty("User-Agent", UA)
    c.setRequestProperty("Accept", "text/html")
    if (c.responseCode !in 200..299) null else c.inputStream.use { String(it.readNBytesCompat(512 * 1024), Charsets.UTF_8) }
  } catch (_: Exception) {
    null
  }

  private fun java.io.InputStream.readNBytesCompat(max: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buf = ByteArray(8192)
    while (out.size() < max) { val n = read(buf, 0, minOf(buf.size, max - out.size())); if (n < 0) break; out.write(buf, 0, n) }
    return out.toByteArray()
  }
}
