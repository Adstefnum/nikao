package expo.modules.nikaolock

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Same cases as the keyword test in shared/engine.test.js: searches only, never an ordinary page. */
class TokenTest {
  @Test fun ordinaryPagesAreNotSearches() {
    assertEquals("", searchText("https://trello.com/c/AbC123xy/42-couples-retreat-booty-camp-planning"))
    assertEquals("", searchText("https://mail.example.com/u/0?token=AFQjCNHjizz8Kq2LmP0xYz"))
  }

  @Test fun searchesAreFound() {
    assertTrue("jizz" in searchText("https://www.google.com/search?q=jizz&hl=en"))
    assertTrue("hot+nude" in searchText("https://www.youtube.com/results?search_query=hot+nude"))
    assertTrue("jizz" in searchText("https://example.com/search/jizz"))
    assertTrue("jizz" in searchText("https://www.google.com/search?%71=jizz"))
    assertTrue("jizz" in searchText("https://www.google.com/search?as_q=jizz"))
    assertFalse("en" in searchText("https://www.google.com/search?q=x&hl=en").split(" "))
  }

  @Test fun communityHosts() {
    assertTrue(domainIn("www.reddit.com", COMMUNITY_HOSTS))
    assertFalse(domainIn("trello.com", COMMUNITY_HOSTS))
  }
}
