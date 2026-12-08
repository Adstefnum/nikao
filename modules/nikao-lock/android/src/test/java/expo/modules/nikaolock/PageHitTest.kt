package expo.modules.nikaolock

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

/** Same cases as the free-host page check tests in shared/engine.test.js, on the same word list. */
class PageHitTest {
  private val pc = Regex("pageCheck: \\{.*?words: \\[(.*?)\\],", RegexOption.DOT_MATCHES_ALL)
    .find(File("../../../shared/lists.js").readText())!!.groupValues[1]
  private val words = pageWordsRegex(Regex("'((?:[^'\\\\]|\\\\.)*)'").findAll(pc).map { it.groupValues[1] }.toList())!!
  private fun hit(html: String) = pageHit(html, words, 2)

  @Test fun explicitPagesBlock() {
    val ad = "<html><head><title>AI Undress – free</title><meta name=\"description\" content=\"Upload any photo, get nudes in seconds. 18+ only\"></head><body><div id=\"root\"></div></body></html>"
    assertEquals(setOf("18+", "nudes", "undress"), hit(ad))
    assertNotNull(hit("<script>window.__DATA__={\"h\":\"Nudify app\",\"s\":\"NSFW results\"}</script>"))
    assertNotNull(hit("<p>Núde photos, naked AI</p>"))
  }

  @Test fun normalPagesStayOpen() {
    assertNull(hit("<h1>My portfolio</h1><p>React, Next.js and Vercel. Contact me.</p>"))
    assertNull(hit("<p>Lawmakers move to ban deepfake nude apps.</p>"))
    assertNull(hit("<p>Dr. Titsworth sells shirts in size XXXL; 118+ stores; pornography law review</p>"))
    assertNull(hit(""))
  }
}
