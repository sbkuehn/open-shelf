// Every outlet that Open Shelf searches. Edit this file to add or remove one.
//
// The free Cloudflare plan allows 50 outgoing requests per call, so sources are split into groups
// that the page calls side by side. Keep every feed group under 35 feeds and every archive group under 20.

export const FEED_GROUP_NAMES = ['World', 'United States', 'Investigations, health, climate, and analysis', 'Technology, cloud, and security', 'Science'];
const bbc = s => 'https://feeds.bbci.co.uk/news/' + s + 'rss.xml';
const guardian = s => 'https://www.theguardian.com/' + s + '/rss';
const npr = n => 'https://feeds.npr.org/' + n + '/rss.xml';
export const FEED_GROUPS = [
  { // World
    'BBC News': [bbc(''), bbc('world/'), bbc('technology/'), bbc('business/'), bbc('science_and_environment/'), bbc('health/')],
    'The Guardian': [guardian('world'), guardian('us-news'), guardian('technology'), guardian('business'), guardian('science')],
    'Al Jazeera': 'https://www.aljazeera.com/xml/rss/all.xml',
    'DW': 'https://rss.dw.com/rdf/rss-en-all',
    'France 24': 'https://www.france24.com/en/rss',
    'Euronews': 'https://www.euronews.com/rss',
    'Sky News': 'https://feeds.skynews.com/feeds/rss/world.xml',
    'The Independent': 'https://www.independent.co.uk/news/world/rss',
    'RTE': 'https://www.rte.ie/feeds/rss/?index=/news/',
    'ABC Australia': 'https://www.abc.net.au/news/feed/51120/rss.xml',
    'RNZ': 'https://www.rnz.co.nz/rss/national.xml',
    'CNA': 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml',
    'Japan Today': 'https://japantoday.com/feed',
    'Middle East Eye': 'https://www.middleeasteye.net/rss',
    'Kyiv Independent': 'https://kyivindependent.com/news-archive/rss/',
    'RFE/RL': 'https://www.rferl.org/api/',
    'Global News': 'https://globalnews.ca/feed/',
    'UN News': 'https://news.un.org/feed/subscribe/en/news/all/rss.xml'
  },
  { // United States
    'NPR': [npr(1001), npr(1019), npr(1006), npr(1007), npr(1128)],
    'PBS News': 'https://www.pbs.org/newshour/feeds/rss/headlines',
    'CBS News': 'https://www.cbsnews.com/latest/rss/main',
    'ABC News': 'https://abcnews.go.com/abcnews/topstories',
    'NBC News': 'https://feeds.nbcnews.com/nbcnews/public/news',
    'Fox News': 'https://moxie.foxnews.com/google-publisher/latest.xml',
    'CNBC': 'https://www.cnbc.com/id/100003114/device/rss/rss.html',
    'Axios': 'https://api.axios.com/feed/',
    'The Hill': 'https://thehill.com/news/feed/',
    'Roll Call': 'https://rollcall.com/feed/',
    'Washington Examiner': 'https://www.washingtonexaminer.com/feed/',
    'Reason': 'https://reason.com/latest/feed/',
    'Mother Jones': 'https://www.motherjones.com/feed/',
    'Texas Tribune': 'https://www.texastribune.org/feeds/main/',
    'CalMatters': 'https://calmatters.org/feed/',
    'Chalkbeat': 'https://www.chalkbeat.org/arc/outboundfeeds/rss/'
  },
  { // Investigations, health, climate, and analysis
    'ProPublica': 'https://www.propublica.org/feeds/propublica/main',
    'The Conversation': 'https://theconversation.com/us/articles.atom',
    'The Marshall Project': 'https://www.themarshallproject.org/rss/recent.rss',
    'The 19th': 'https://19thnews.org/feed/',
    'KFF Health News': 'https://kffhealthnews.org/feed/',
    'Inside Climate News': 'https://insideclimatenews.org/feed/',
    'Grist': 'https://grist.org/feed/',
    'Carbon Brief': 'https://www.carbonbrief.org/feed/',
    'Yale E360': 'https://e360.yale.edu/feed.xml',
    'Canary Media': 'https://www.canarymedia.com/rss.rss',
    'Electrek': 'https://electrek.co/feed/',
    'Mongabay': 'https://news.mongabay.com/feed/',
    'Undark': 'https://undark.org/feed/',
    'Global Voices': 'https://globalvoices.org/feed/',
    'Rest of World': 'https://restofworld.org/feed/latest/',
    'The New Humanitarian': 'https://www.thenewhumanitarian.org/rss/all.xml',
    'Big Think': 'https://bigthink.com/feed/'
  },
  { // Technology, cloud, and security
    'Ars Technica': 'https://feeds.arstechnica.com/arstechnica/index',
    'The Register': 'https://www.theregister.com/headlines.atom',
    'TechCrunch': 'https://techcrunch.com/feed/',
    'Engadget': 'https://www.engadget.com/rss.xml',
    'ZDNET': 'https://www.zdnet.com/news/rss.xml',
    'TechRadar': 'https://www.techradar.com/feeds.xml',
    "Tom's Hardware": 'https://www.tomshardware.com/feeds/all',
    '9to5Mac': 'https://9to5mac.com/feed/',
    'InfoQ': 'https://feed.infoq.com/',
    'The New Stack': 'https://thenewstack.io/feed/',
    'Data Center Knowledge': 'https://www.datacenterknowledge.com/rss.xml',
    'AWS News Blog': 'https://aws.amazon.com/blogs/aws/feed/',
    'Azure Blog': 'https://azure.microsoft.com/en-us/blog/feed/',
    'Google Cloud Blog': 'https://cloudblog.withgoogle.com/rss/',
    'CyberScoop': 'https://cyberscoop.com/feed/',
    'Krebs on Security': 'https://krebsonsecurity.com/feed/',
    'Dark Reading': 'https://www.darkreading.com/rss.xml',
    'SecurityWeek': 'https://www.securityweek.com/feed/',
    'The Hacker News': 'https://feeds.feedburner.com/TheHackersNews',
    'The Record': 'https://therecord.media/feed',
    'Help Net Security': 'https://www.helpnetsecurity.com/feed/'
  },
  { // Science
    'ScienceDaily': 'https://www.sciencedaily.com/rss/all.xml',
    'Phys.org': 'https://phys.org/rss-feed/',
    'Tech Xplore': 'https://techxplore.com/rss-feed/',
    'Medical Xpress': 'https://medicalxpress.com/rss-feed/',
    'Science News': 'https://www.sciencenews.org/feed',
    'Live Science': 'https://www.livescience.com/feeds/all',
    'Space.com': 'https://www.space.com/feeds/all',
    'NASA': 'https://www.nasa.gov/feed/',
    'Eos': 'https://eos.org/feed',
    'Quanta Magazine': 'https://api.quantamagazine.org/feed/',
    'Knowable Magazine': 'https://knowablemagazine.org/rss',
    'IEEE Spectrum': 'https://spectrum.ieee.org/feeds/feed.rss',
    'MIT News': 'https://news.mit.edu/rss/feed'
  }
];

// Outlets whose full archive can be searched through the public WordPress API.
// Each one was checked to allow automated access to that API in its robots.txt file.
export const ARCHIVE_GROUPS = [
  {
    'ProPublica': 'www.propublica.org',
    'KFF Health News': 'kffhealthnews.org',
    'Inside Climate News': 'insideclimatenews.org',
    'Undark': 'undark.org',
    'Eos': 'eos.org',
    'CyberScoop': 'cyberscoop.com',
    'FedScoop': 'fedscoop.com',
    'StateScoop': 'statescoop.com',
    'DefenseScoop': 'defensescoop.com',
    'Capitol News Illinois': 'capitolnewsillinois.com'
  },
  {
    'CalMatters': 'calmatters.org',
    'The 19th': '19thnews.org',
    'The Intercept': 'theintercept.com',
    'Mother Jones': 'www.motherjones.com',
    'Reason': 'reason.com',
    'Washington Examiner': 'www.washingtonexaminer.com',
    'Carbon Brief': 'www.carbonbrief.org',
    'Civil Eats': 'civileats.com',
    'Mongabay': 'news.mongabay.com',
    'Global Voices': 'globalvoices.org'
  }
];
