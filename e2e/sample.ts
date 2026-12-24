/** Written for the tests and screenshots. The people and places are invented. */
const paragraphs = [
  'For most of the year the river at Harrow Weir is easy to ignore. It slides past the mill at walking pace, brown and unhurried, and the people who cross the footbridge each morning rarely look down.',
  'Then the snow melts. In the last week of March the water rises by the height of a door, and the whole town becomes <em>meticulous</em> about sandbags. Children count the branches going past. Nobody walks on the lower path.',
  'Ines Falk has measured the level every day for nineteen years. She writes it in pencil, because ink runs, and she reads the number aloud to an empty shed. “A river is only a habit the land has,” she says. “My job is to notice when the habit changes.”',
  'What she has noticed is that the flood now arrives earlier. The change is small in any one year, and easy to doubt. Across nineteen springs it is hard to explain away, and her notebooks have become the longest unbroken record in the valley.',
];
const story = [...paragraphs, ...paragraphs.map((p) => p.replace('Harrow Weir', 'the lower lock')), ...paragraphs.map((p) => p.replace('Harrow Weir', 'the old ferry')), ...paragraphs.map((p) => p.replace('Harrow Weir', 'Stone Bend')), ...paragraphs.map((p) => p.replace('Harrow Weir', 'the salt road'))];

export const ARTICLE = `<!doctype html><html lang="en"><head><title>The woman who listens to a river | The Valley Post</title>
<meta property="og:title" content="The woman who listens to a river"><meta property="og:site_name" content="The Valley Post"><meta name="author" content="Tomas Reed">
<style>body{font:14px Arial;margin:0}nav,aside{background:#036;color:#fff;padding:20px}aside{background:#fd0;color:#000}</style></head><body>
<nav><a href="/1">News</a> <a href="/2">Sport</a> <a href="/3">Offers</a></nav><aside class="ad-banner">HUGE SALE! Click now</aside>
<article><h1>The woman who listens to a river</h1>${story.map((p, i) => `<p>${p}</p>${i === 1 ? '<figure><img src="/mill.svg" alt="A mill beside high water" width="800" height="360"><figcaption>The mill at Harrow Weir in spring.</figcaption></figure>' : ''}${i === 3 ? '<h2>Nineteen springs</h2><table><tr><th>Year</th><th>First day above two metres</th></tr><tr><td>First</td><td>2 April</td></tr><tr><td>Latest</td><td>19 March</td></tr></table>' : ''}`).join('')}
<p onclick="alert(1)">Her notes are <a href="/notes">kept at the library</a>.</p><script>document.title='x'</script></article>
<div class="newsletter-popup">Subscribe to our newsletter</div><footer>Cookie settings</footer></body></html>`;

export const PLAIN = `<!doctype html><title>Notes</title><div>${Array.from({ length: 30 }, (_, i) => `<div><b>Item ${i}</b> short text here</div>`).join('')}</div>`;
