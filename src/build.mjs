// Static site build: node src/build.mjs  -> writes ./docs (served by GitHub Pages)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, REVIEWS, SERVICES, ARTICLES } from "./data.mjs";

const SRC = dirname(fileURLToPath(import.meta.url));
const OUT = join(SRC, "..", "docs");
const P = SITE.path; // path prefix on github pages
const RAW_CSS = readFileSync(join(SRC, "site.css"), "utf8");
{ let d = 0; for (const ch of RAW_CSS) { d += ch === "{" ? 1 : ch === "}" ? -1 : 0; if (d < 0) break; } if (d !== 0) throw new Error("site.css has unbalanced braces"); }
const CSS = RAW_CSS.replace(/\s*\n\s*/g, "").replace(/\s*([{};:,])\s*/g, "$1");
const MAP = readFileSync(join(SRC, "map.svg"), "utf8").replace(/<!--.*?-->/g, "").replace(/\n\s*/g, "");
const ADDR = `${SITE.street}, ${SITE.city}, ${SITE.region} ${SITE.zip}`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ICON = {
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
};
const STARS = `<span class="stars" aria-label="5 out of 5 stars">★★★★★</span>`;

// ---------- structured data ----------
const BUSINESS_ID = `${SITE.base}/#business`;
const businessLd = {
  "@context": "https://schema.org",
  "@type": "AutoRepair",
  "@id": BUSINESS_ID,
  name: SITE.name,
  url: `${SITE.base}/`,
  telephone: "+1-727-386-5377",
  image: `${SITE.base}/og.png`,
  logo: `${SITE.base}/favicon.svg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: SITE.street,
    addressLocality: SITE.city,
    addressRegion: SITE.region,
    postalCode: SITE.zip,
    addressCountry: "US",
  },
  geo: { "@type": "GeoCoordinates", latitude: SITE.lat, longitude: SITE.lng },
  hasMap: SITE.googleUrl,
  sameAs: [SITE.googleUrl],
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "17:00",
    },
  ],
  areaServed: SITE.areas.map((a) => ({ "@type": "City", name: `${a}, FL` })),
  paymentAccepted: "Credit Card, Debit Card",
  employee: [
    { "@type": "Person", name: "Mark", jobTitle: "Mechanic" },
    { "@type": "Person", name: "Jesse Crawford", jobTitle: "Owner" },
  ],
  founder: { "@type": "Person", name: "Jesse Crawford" },
  email: SITE.email,
  makesOffer: SERVICES.map(([name]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
};
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

// ---------- shared chrome ----------
function head({ title, description, path, type = "website", extra = "" }) {
  const url = `${SITE.base}${path}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#16181b">
<meta name="geo.region" content="US-FL">
<meta name="geo.placename" content="Largo">
<meta name="geo.position" content="${SITE.lat};${SITE.lng}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.base}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${P}/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..100,400..900&display=swap">
<style>${CSS}</style>
${extra}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap">
    <a class="logo" href="${P}/" aria-label="${SITE.name} home">
      <span class="logo-mark" aria-hidden="true">FA</span>
      <span class="logo-txt">Fast Auto Repair<small>LARGO · FLORIDA</small></span>
    </a>
    <nav class="nav" aria-label="Main">
      <a href="${P}/#services">Services</a>
      <a href="${P}/reviews/">Reviews</a>
      <a href="${P}/articles/">Car advice</a>
      <a href="${P}/#visit">Hours &amp; directions</a>
    </nav>
    <a class="top-call" href="${SITE.phoneHref}" data-call="header">${ICON.phone}<span>${SITE.phone}</span></a>
  </div>
</header>
<main id="main">`;
}

function foot() {
  return `</main>
<section class="final">
  <div class="wrap">
    <h2 class="display">Car acting up?<br>Call Mark &amp; Jesse.</h2>
    <a class="btn btn-call" href="${SITE.phoneHref}" data-call="footer-cta">${ICON.phone} ${SITE.phone}</a>
  </div>
</section>
<footer class="foot">
  <div class="wrap">
    <div>
      <span class="logo-txt">Fast Auto Repair</span>
      <p>Honest, independent auto repair in Largo, Florida. Serving ${SITE.areas.slice(0, -1).join(", ")} and ${SITE.areas.at(-1)}.</p>
      <p><a href="${SITE.googleUrl}" rel="noopener" target="_blank">★ ${SITE.rating} on Google · ${SITE.reviewCount} reviews</a></p>
      <ul class="foot-nav"><li><a href="${P}/#services">Services</a></li><li><a href="${P}/reviews/">Reviews</a></li><li><a href="${P}/articles/">Car advice</a></li><li><a href="${P}/#faq">FAQ</a></li><li><a href="${P}/#visit">Hours &amp; map</a></li></ul>
    </div>
    <div>
      <h2 class="label">Visit</h2>
      <p>${SITE.street}<br>${SITE.city}, ${SITE.region} ${SITE.zip}<br><a href="${SITE.phoneHref}">${SITE.phone}</a><br><a href="mailto:${SITE.email}">${SITE.email}</a><br>Mon–Fri 8 AM – 5 PM</p>
      <p><a href="${SITE.directionsUrl}" rel="noopener" target="_blank">Open in Google Maps →</a></p>
    </div>
    <div>
      <h2 class="label">Car advice</h2>
      <ul>${ARTICLES.map((a) => `<li><a href="${P}/articles/${a.slug}/">${esc(a.short)}</a></li>`).join("")}</ul>
    </div>
    <p class="fine">© ${new Date().getFullYear()} Fast Auto Repair · ${ADDR}. Customer reviews are from Google and lightly trimmed for length.</p>
  </div>
</footer>
<nav class="callbar" aria-label="Quick contact">
  <a href="${SITE.phoneHref}" data-call="callbar">${ICON.phone} Call now</a>
  <a href="${SITE.directionsUrl}" rel="noopener" target="_blank">${ICON.pin} Google Maps</a>
</nav>
<script>
(function(){
  var p={};new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});
  var days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],d=days.indexOf(p.weekday),m=(+p.hour%24)*60+(+p.minute);
  var wk=d>=1&&d<=5,open=wk&&m>=480&&m<1020,txt;
  if(open)txt='Open now · until 5 PM';
  else if(wk&&m<480)txt='Closed · opens 8 AM today';
  else{txt='Closed · opens 8 AM '+(d===5||d===6||d===0?'Monday':'tomorrow');}
  document.querySelectorAll('[data-status]').forEach(function(el){el.classList.toggle('open',open);el.lastChild.textContent=txt});
  var row=document.querySelector('.hours tr[data-d="'+d+'"]');if(row)row.classList.add('today');
})();
</script>
</body>
</html>`;
}

const status = () => `<span class="status" data-status><i></i><span>Mon–Fri 8 AM – 5 PM</span></span>`;
const callBtn = (label = `Call ${SITE.phone}`, where = "body") =>
  `<a class="btn btn-call" href="${SITE.phoneHref}" data-call="${where}">${ICON.phone} ${label}</a>`;

const revCard = (r, feature = false) => `<figure class="rev${feature ? " feature" : ""}">
  ${STARS}
  <p>${esc(feature ? r.short : r.text)}</p>
  <footer><b>${esc(r.who)}</b><span>Google · ${r.when}</span></footer>
</figure>`;

const byWho = (w) => REVIEWS.find((r) => r.who === w);
const quote = (w) => {
  const r = byWho(w);
  return `<blockquote>${esc(r.short)}<cite>${esc(r.who)}</cite></blockquote>`;
};

// ---------- pages ----------
function home() {
  const faqs = [
    ["Do I need an appointment?", `Appointments are recommended, so give us a call at ${SITE.phone}. We can often fit you in the same day or next day, especially for things like brakes, batteries and alternators.`],
    ["Do you give free estimates?", "Yes. We’ll look at the car, tell you what’s wrong in plain English, and give you a price before any work starts. If something else comes up, we call you first."],
    ["How fast can you fix my car?", "A lot of common repairs are done the same day. Customers regularly tell us about alternators done in about an hour and cars dropped off at 8 and ready before 5. Bigger jobs depend on parts, and we’ll tell you up front."],
    ["What kinds of cars do you work on?", "Most domestic and import cars, trucks and SUVs. Our customers bring in everything from Honda CR-Vs and Nissan Versas to Ford F-150s, Jeeps and Chevy Trailblazers."],
    ["Can you beat my dealership quote?", "Often, yes. Independent shops usually have lower labor rates, and we look for the simplest fix that actually solves the problem. Bring your written dealer estimate and we’ll give you our honest take."],
    ["What forms of payment do you accept?", "We accept credit and debit cards."],
    ["Where are you located?", `We’re at ${ADDR}, on Ulmerton Road in Largo. It’s an easy drive from Clearwater, Seminole, Pinellas Park and Belleair Bluffs. The entrance is wheelchair accessible.`],
    ["The shop is hard to spot. How do I find it?", "We’re tucked back from the road, so it’s easy to miss. At the traffic light where Ulmerton Rd meets Lake Ave, turn south onto Lake Ave, then take the first left into the business park. We’re Unit 3C in the front building with the yellow FA sign."],
  ];
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  const siteLd = { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: `${SITE.base}/` };
  const wall = ["Karen T.", "Sandy D.", "Michael S.", "Tachia P.", "Brooklyn P.", "Lisa L."].map(byWho);

  return (
    head({
      title: "Fast Auto Repair | Honest Mechanic in Largo, FL · (727) 386-5377",
      description:
        "Honest, independent auto repair in Largo, FL. Mark & Jesse fix brakes, alternators, A/C, engines and more, often the same day. Rated 4.9★ on Google. Free estimates.",
      path: "/",
      extra: ld(businessLd) + ld(faqLd) + ld(siteLd),
    }) +
    `
<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <p class="eyebrow">Independent auto repair · Largo, FL</p>
      <h1 class="display"><span>The honest</span><span>mechanic your</span><span><mark>neighbors</mark> trust.</span></h1>
      <p class="lede">Mark and Jesse have been fixing Pinellas County cars for years with straight answers, fair prices, and a lot of repairs done the same day. No upsells. No runaround.</p>
      <div class="cta-row">
        ${callBtn(`Call ${SITE.phone}`, "hero")}
        <a class="btn btn-ghost" href="${SITE.directionsUrl}" rel="noopener" target="_blank">${ICON.pin} Google Maps</a>
      </div>
      <div class="proof">
        <span>${STARS} <b>${SITE.rating}</b> on Google · <a href="${P}/reviews/">${SITE.reviewCount} reviews</a></span>
        <span><b>Free</b> estimates</span>
        ${status()}
      </div>
    </div>
    <aside class="ticket" aria-label="A real repair, from a customer review">
      <div class="t-head"><span>Repair order</span><em>From a real review</em></div>
      <div class="t-body">
        <div class="t-row strike"><span>Dealership quote</span><span>$4,800+</span></div>
        <div class="t-row"><span>Photos during repair</span><span>Yes</span></div>
        <div class="t-row"><span>Surprises at pickup</span><span>None</span></div>
        <div class="t-row total"><span>Fast Auto Repair</span><span>Under half</span></div>
        <p class="t-note">“Honestly I’ve never had a better experience. He showed me pictures of the work as it was being done and explained everything.”<cite>Christopher W. · Google review</cite></p>
      </div>
      <span class="stamp" aria-hidden="true">Saved $2,400+</span>
    </aside>
  </div>
</section>

<section class="band on-dark" aria-label="Customer story">
  <div class="wrap">
    <figure>
      <blockquote class="big"><q>Pull up a chair. You can watch everything I do.</q></blockquote>
      <figcaption><b>That’s what Mark told Cristina D. the first time she came in,</b> after another shop had taken advantage of her. That was over 20 years ago. She still won’t let anyone else touch her cars.</figcaption>
    </figure>
  </div>
</section>

<section class="sec" id="why">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">Why people drive in from Dunedin</p>
        <h2 class="display" style="margin-top:16px">What 100+ reviews keep saying</h2>
      </div>
      <p>We didn’t write these. They’re from Google, and the same three things come up again and again.</p>
    </div>
    <div class="why">
      <div>
        <span class="num">01</span>
        <h3>They won’t sell you what you don’t need</h3>
        <p>You get the real diagnosis, the simplest fix that works, and an honest answer about what can wait.</p>
        ${quote("Michael S.")}
        ${quote("Brooklyn P.")}
      </div>
      <div>
        <span class="num">02</span>
        <h3>Back on the road, usually same day</h3>
        <p>Call in the morning and a lot of jobs are done by lunch. Brakes, alternators, belts and batteries rarely take more than a day.</p>
        ${quote("Tachia P.")}
        ${quote("Shantell M.")}
      </div>
      <div>
        <span class="num">03</span>
        <h3>Treated like family, not a ticket number</h3>
        <p>Same two mechanics every time. They remember your car and they call you before doing anything extra.</p>
        ${quote("Karen T.")}
        ${quote("Lisa L.")}
      </div>
    </div>
  </div>
</section>

<section class="sec" id="services">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">Services</p>
        <h2 class="display" style="margin-top:16px">What we fix</h2>
      </div>
      <p>Cars, trucks and SUVs, domestic and import. If it’s making a noise, leaking, or lighting up the dash, start with a call.</p>
    </div>
    <div class="svc">
      ${SERVICES.map(([name, desc, art], i) => {
        const a = { brakes: "brake-noises-what-they-mean", alternator: "signs-your-alternator-is-going-out", ac: "car-ac-blowing-warm-florida" }[art];
        const h = a ? `<a href="${P}/articles/${a}/">${esc(name)}</a>` : esc(name);
        return `<div class="svc-item"><span class="n">${String(i + 1).padStart(2, "0")}</span><h3>${h}</h3><p>${esc(desc)}</p></div>`;
      }).join("")}
    </div>
    <div class="svc-foot">
      <p><b>Don’t see it?</b> As one longtime customer put it, “no job too big or small.” Call and describe what’s going on. We’ll tell you if it’s something we can help with.</p>
      ${callBtn("Call for a free estimate", "services")}
    </div>
  </div>
</section>

<section class="sec" id="how">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">How it works</p>
        <h2 class="display" style="margin-top:16px">No surprises. Ever.</h2>
      </div>
      <p>The way a repair should go, every time.</p>
    </div>
    <div class="steps">
      <div class="step"><h3>Call or stop by</h3><p>Tell us what the car’s doing. We’ll usually get you in the same day or next.</p></div>
      <div class="step"><h3>We show you the problem</h3><p>Plain-English diagnosis, photos if you want them, and a free estimate before any wrench turns.</p></div>
      <div class="step"><h3>Fixed right, priced as quoted</h3><p>If we find anything else, we call first. The price we quote is the price you pay.</p></div>
    </div>
  </div>
</section>

<section class="sec" id="reviews">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">Reviews</p>
        <h2 class="display" style="margin-top:16px">In their own words</h2>
      </div>
      <div>
        <a class="g-badge" href="${SITE.googleUrl}" rel="noopener" target="_blank">
          <span class="score">${SITE.rating}</span>
          <span>${STARS}<small>${SITE.reviewCount} Google reviews · Read them all →</small></span>
        </a>
      </div>
    </div>
    <div class="revs">
      ${revCard(byWho("Lisa L."), true)}
      ${wall.filter((r) => r.who !== "Lisa L.").map((r) => revCard(r)).join("")}
      ${revCard(byWho("Jay T."), true)}
    </div>
    <p style="margin-top:12px"><a class="btn btn-ghost" href="${P}/reviews/">See more reviews</a></p>
  </div>
</section>

<section class="sec" id="advice">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">Car advice</p>
        <h2 class="display" style="margin-top:16px">Straight answers</h2>
      </div>
      <p>The stuff we explain at the counter every week, written down. Read it before you spend a dollar anywhere.</p>
    </div>
    <div class="arts">
      ${ARTICLES.map((a) => artCard(a)).join("")}
    </div>
  </div>
</section>

<section class="sec" id="faq">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">FAQ</p>
        <h2 class="display" style="margin-top:16px">Common questions</h2>
      </div>
    </div>
    <div class="faq">
      ${faqs.map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
    </div>
  </div>
</section>

${visit()}
` +
    foot()
  );
}

function visit() {
  const dayIdx = [1, 2, 3, 4, 5, 6, 0];
  return `<section class="sec" id="visit">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow">Hours &amp; directions</p>
        <h2 class="display" style="margin-top:16px">Find the shop</h2>
      </div>
      <p>We’re a little hidden: just off Ulmerton at Lake Ave, back in the business park. Look for the yellow FA sign on Unit 3C.</p>
    </div>
    <div class="visit">
      <div class="visit-info">
        <h3>Fast Auto Repair</h3>
        <p class="addr">${SITE.street}<br>${SITE.city}, ${SITE.region} ${SITE.zip}</p>
        ${status()}
        <table class="hours"><tbody>
          ${SITE.hours.map(([d, h], i) => `<tr data-d="${dayIdx[i]}"><td>${d}</td><td>${h}</td></tr>`).join("")}
        </tbody></table>
        <div class="cta-row">
          ${callBtn(SITE.phone, "visit")}
          <a class="btn btn-ghost" href="${SITE.directionsUrl}" rel="noopener" target="_blank">${ICON.pin} Google Maps</a>
        </div>
        <p class="areas">Proudly serving ${SITE.areas.join(", ")} and the rest of Pinellas County. Appointments recommended. Credit &amp; debit cards accepted. Wheelchair-accessible entrance.</p>
      </div>
      <div class="map">
        ${MAP}
        <p class="map-foot">Tucked back from Ulmerton, so it’s easy to drive past. <a href="${SITE.directionsUrl}" rel="noopener" target="_blank">Open in Google Maps →</a></p>
      </div>
    </div>
  </div>
</section>`;
}

function artCard(a, lvl = 3) {
  return `<a class="art-card" href="${P}/articles/${a.slug}/">
    <span class="k">${esc(a.kicker)}</span>
    <h${lvl} class="art-t">${esc(a.title)}</h${lvl}>
    <span class="meta"><span>${a.read} read</span><span>Read →</span></span>
  </a>`;
}

function reviewsPage() {
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.base}/` },
      { "@type": "ListItem", position: 2, name: "Reviews", item: `${SITE.base}/reviews/` },
    ],
  };
  return (
    head({
      title: "Customer Reviews | Fast Auto Repair, Largo FL (4.9★ on Google)",
      description:
        "Read what Largo, Clearwater and Dunedin drivers say about Fast Auto Repair. 4.9 stars across 106 Google reviews: honest mechanics, fair prices, same-day repairs.",
      path: "/reviews/",
      extra: ld(crumbs),
    }) +
    `
<div class="wrap">
  <p class="crumbs"><a href="${P}/">Home</a> / Reviews</p>
  <header class="post-head">
    <p class="eyebrow">${SITE.rating} stars · ${SITE.reviewCount} Google reviews</p>
    <h1 class="display">“I finally found an honest mechanic.”</h1>
    <p class="lede">Real reviews from real customers, copied from our Google listing. Some are lightly trimmed for length. For the full list, <a href="${SITE.googleUrl}" rel="noopener" target="_blank">read them on Google</a>.</p>
  </header>
  <div class="revs" style="padding:44px 0 70px">
    ${REVIEWS.map((r, i) => revCard(r, i === 0 || i === 6 || i === 12)).join("")}
  </div>
  <div class="inline-cta" style="margin:0 0 90px">
    <p>Ready to see what the fuss is about? Call Mark &amp; Jesse for a free estimate.</p>
    ${callBtn(SITE.phone, "reviews")}
  </div>
</div>
` +
    foot()
  );
}

function articlesIndex() {
  return (
    head({
      title: "Car Repair Advice for Largo Drivers | Fast Auto Repair",
      description:
        "Plain-English car repair guides from Fast Auto Repair in Largo, FL: brake noises, alternator warning signs, A/C problems in Florida heat, and how to find an honest mechanic.",
      path: "/articles/",
    }) +
    `
<div class="wrap">
  <p class="crumbs"><a href="${P}/">Home</a> / Car advice</p>
  <header class="post-head">
    <p class="eyebrow">Car advice</p>
    <h1 class="display">Straight answers from the shop floor</h1>
    <p class="lede">Guides written for Pinellas County drivers. Know what’s wrong, what it should cost, and what can wait before you walk into any shop.</p>
  </header>
  <div class="arts" style="padding:44px 0 90px">${ARTICLES.map((a) => artCard(a, 2)).join("")}</div>
</div>
` +
    foot()
  );
}

function articlePage(a) {
  const others = ARTICLES.filter((x) => x.slug !== a.slug);
  const ctaBox = `<div class="inline-cta"><p>Not sure what you’re dealing with? Mark &amp; Jesse will take a look and give you a free, straight estimate.</p>${callBtn(SITE.phone, "article-inline")}</div>`;
  const body = readFileSync(join(SRC, "articles", `${a.slug}.html`), "utf8")
    .replaceAll("{{CTA}}", ctaBox)
    .replaceAll("{{BASE}}", P)
    .replaceAll("{{TEL}}", SITE.phoneHref)
    .replaceAll("{{PHONE}}", SITE.phone)
    .split(/(<[^>]+>)/)
    .map((s) => (s.startsWith("<") ? s : s.replace(/(^|[\s(—])"/g, "$1“").replace(/"/g, "”").replace(/'/g, "’")))
    .join("");
  const url = `${SITE.base}/articles/${a.slug}/`;
  const postLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: a.title,
    description: a.description,
    datePublished: a.date,
    dateModified: a.date,
    mainEntityOfPage: url,
    image: `${SITE.base}/og.png`,
    author: { "@type": "Organization", name: SITE.name, url: `${SITE.base}/` },
    publisher: { "@id": BUSINESS_ID },
    about: { "@id": BUSINESS_ID },
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.base}/` },
      { "@type": "ListItem", position: 2, name: "Car advice", item: `${SITE.base}/articles/` },
      { "@type": "ListItem", position: 3, name: a.title, item: url },
    ],
  };
  const pretty = new Date(a.date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return (
    head({
      title: `${a.seo} | Fast Auto Repair`,
      description: a.description,
      path: `/articles/${a.slug}/`,
      type: "article",
      extra: ld(postLd) + ld(crumbs),
    }) +
    `
<div class="wrap">
  <p class="crumbs"><a href="${P}/">Home</a> / <a href="${P}/articles/">Car advice</a></p>
  <header class="post-head">
    <p class="eyebrow">${esc(a.kicker)}</p>
    <h1 class="display">${esc(a.title)}</h1>
    <p class="post-meta"><span>By Fast Auto Repair, Largo FL</span><time datetime="${a.date}">${pretty}</time><span>${a.read} read</span></p>
  </header>
  <div class="post">
    <article class="prose">${body}</article>
    <aside class="aside">
      <div class="aside-card on-dark">
        ${status()}
        <h3>Get it looked at</h3>
        <p>Free estimates, honest answers, and many repairs done same day. ${SITE.street}, Largo.</p>
        ${callBtn(SITE.phone, "article-aside")}
      </div>
      <div class="aside-more">
        <h2 class="label">More car advice</h2>
        <ul>${others.map((o) => `<li><a href="${P}/articles/${o.slug}/">${esc(o.title)}</a></li>`).join("")}</ul>
      </div>
    </aside>
  </div>
</div>
` +
    foot()
  );
}

function notFound() {
  return (
    head({ title: "Page not found | Fast Auto Repair Largo", description: "That page doesn't exist.", path: "/404.html" }).replace(
      '<link rel="canonical"',
      '<meta name="robots" content="noindex"><link rel="canonical"'
    ) +
    `<div class="wrap nf"><p class="eyebrow">404</p><h1 class="display">Wrong turn.</h1><p class="lede">That page doesn’t exist, but the shop does.</p><div class="cta-row">${callBtn(SITE.phone, "404")}<a class="btn btn-ghost" href="${P}/">Back to home</a></div></div>` +
    foot()
  );
}

// ---------- write ----------
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
const write = (rel, html) => {
  const f = join(OUT, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
};
write("index.html", home());
write("reviews/index.html", reviewsPage());
write("articles/index.html", articlesIndex());
ARTICLES.forEach((a) => write(`articles/${a.slug}/index.html`, articlePage(a)));
write("404.html", notFound());
write(
  "favicon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#16181b"/><text x="32" y="44" text-anchor="middle" font-family="Arial Narrow,Arial,sans-serif" font-weight="900" font-size="32" fill="#f5b400">FA</text></svg>`
);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.base}/sitemap.xml\n`);
const urls = ["/", "/reviews/", "/articles/", ...ARTICLES.map((a) => `/articles/${a.slug}/`)];
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE.base}${u}</loc><lastmod>2026-12-04</lastmod></url>`)
    .join("\n")}\n</urlset>\n`
);
write(".nojekyll", "");
if (existsSync(join(SRC, "og.png"))) copyFileSync(join(SRC, "og.png"), join(OUT, "og.png"));
console.log("built", urls.length, "pages ->", OUT);
