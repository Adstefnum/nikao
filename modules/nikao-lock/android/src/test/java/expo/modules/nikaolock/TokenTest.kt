package expo.modules.nikaolock

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Same cases as the token test in shared/engine.test.js. */
class TokenTest {
  private fun words(url: String) = normText(urlKey(dropTokens(url)))

  @Test fun randomTokensInQueryValuesAreDropped() {
    assertFalse("jizz" in words("https://mail.example.com/u/0?token=AFQjCNHjizz8Kq2LmP0xYz"))
  }

  @Test fun slugsAndSearchesStay() {
    assertTrue("jizz" in words("https://example.com/free-jizz-videos"))
    assertTrue("jizz" in words("https://www.google.com/search?q=jizz"))
    assertTrue("jizz" in words("https://www.google.com/search?q=JizzVideos2024Free"))
    assertTrue("jizz" in words("https://example.com/v/JizzVideos2024Free"))
  }

  @Test fun signInHostsAreListed() {
    assertTrue("accounts.google.com" in KEYWORD_FREE_HOSTS)
  }
}
