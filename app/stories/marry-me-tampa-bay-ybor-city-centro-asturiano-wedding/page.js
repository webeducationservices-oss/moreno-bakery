import Image from "next/image";
import Link from "next/link";
import styles from "../stories.module.css";

const ARTICLE_URL =
  "https://marrymetampabay.com/green-ybor-city-centro-asturiano-de-tampa-wedding/";
const VENDOR_URL = "https://marrymetampabay.com/tampa-wedding-vendor/moreno-bakery/";
const PAGE_PATH = "/stories/marry-me-tampa-bay-ybor-city-centro-asturiano-wedding";

const TITLE = "Featured on Marry Me Tampa Bay: An Ybor City Wedding at Centro Asturiano";
const DESCRIPTION =
  "Moreno Bakery made every dessert for Edyney and Brett's olive green and burgundy Ybor City wedding at Centro Asturiano de Tampa, featured on Marry Me Tampa Bay.";

export const metadata = {
  title: { absolute: `${TITLE} | Moreno Bakery` },
  description: DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/images/story/centro-asturiano-wedding-cake-og.jpg", width: 1200, height: 630 }],
  },
};

export default function CentroAsturianoWeddingPost() {
  return (
    <>
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className={styles.articleHero}>
        <Image
          src="/images/story/centro-asturiano-wedding-cake-wide.webp"
          alt="Moreno Bakery's two-tier vintage piped wedding cake with cherries at Centro Asturiano de Tampa"
          width={1600}
          height={900}
          className={styles.articleHeroImage}
          priority
        />
        <div className={styles.articleHeroOverlay} />
        <div className={styles.articleHeroContent}>
          <span className={styles.tag}>Featured</span>
          <h1>
            Featured on Marry Me Tampa Bay: An Ybor City Wedding at Centro
            Asturiano
          </h1>
        </div>
      </section>

      {/* ── Article Body ──────────────────────────────────── */}
      <article className={styles.articleBody}>
        <p>
          Edyney and Brett’s wedding in Ybor City was a celebration of Tampa,
          family, and heritage, and every dessert on the table came from Moreno
          Bakery. The wedding was featured on{" "}
          <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
            Marry Me Tampa Bay
          </a>
          , where the couple described Moreno as one of their favorite local
          bakeries.
        </p>
        <p>
          Both of them grew up in the area. They exchanged vows in a bilingual
          ceremony, in English and Spanish, and celebrated with 150 guests in
          the grand ballroom of Centro Asturiano de Tampa. The venue holds
          family history for the bride: her mother and grandmother went there
          after arriving in Florida from Cuba in the 1960s.
        </p>

        <figure style={{ margin: "var(--space-2xl) auto", maxWidth: "440px", textAlign: "center" }}>
          <Image
            src="/images/story/centro-asturiano-wedding-cake.webp"
            alt="Two-tier heart-shaped white wedding cake with vintage piping, red cherries, and just married piped on top, made by Moreno Bakery"
            width={800}
            height={1200}
            style={{ width: "100%", height: "auto", borderRadius: "var(--radius-lg)" }}
          />
          <figcaption style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "var(--space-sm)", lineHeight: 1.6 }}>
            Moreno Bakery’s vintage piped cake at Centro Asturiano de Tampa.
            Photo by Vanessa Milford Photo, via{" "}
            <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
              Marry Me Tampa Bay
            </a>
            .
          </figcaption>
        </figure>

        <h2>A Vintage Cake for a Historic Room</h2>
        <p>
          The couple chose olive green, ivory, and pops of burgundy, colors
          you see all around Ybor City. Their cake leaned into the same
          old-Tampa feel: two heart-shaped tiers in white buttercream, finished
          with layered vintage piping, bright red cherries, and “just married”
          piped across the top, set on a gold board.
        </p>
        <p>
          It is a retro style that suits a ballroom full of crystal
          chandeliers and a black and white checkered dance floor, and it
          photographs beautifully up close.
        </p>

        <div className={styles.pullQuote}>
          <p>
            The couple sourced all of their desserts from Moreno Bakery, and
            the dessert table was empty by the end of the night.
          </p>
        </div>

        <h2>The Whole Dessert Table, From One Bakery</h2>
        <p>
          Moreno Bakery made the cake and the rest of the desserts. In the
          feature, the bride remembered the dessert table as delicious, and
          depleted, by the end of the night.
        </p>
        <p>
          For couples, one bakery for every sweet keeps planning simple: one
          point of contact, one delivery, and a dessert table where everything
          looks and tastes like it belongs together.
        </p>

        <h2>Planning a Wedding in the Tampa Bay Area?</h2>
        <p>
          See Moreno Bakery’s{" "}
          <a href={VENDOR_URL} target="_blank" rel="noopener noreferrer">
            vendor profile on Marry Me Tampa Bay
          </a>
          , read the full feature on{" "}
          <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
            Edyney and Brett’s Ybor City wedding
          </a>
          , or start with a{" "}
          <Link href="/events/wedding-cakes/tastings">wedding cake tasting</Link>.
        </p>

        {/* ── CTA ─── */}
        <div className={styles.articleCta}>
          <h3>Planning Your Wedding Cake?</h3>
          <p>
            Tell us about your date, your venue, and the look you are going for.
            We will help you plan a cake and dessert table that fits the day.
          </p>
          <div className={styles.articleCtaLinks}>
            <Link href="/contact?form=wedding-cake" className="btn btn-primary">Start a Wedding Cake Inquiry</Link>
            <Link href="/events/wedding-cakes/tastings" className="btn btn-secondary">Book a Tasting</Link>
            <Link href="/events/wedding-cakes" className="btn btn-secondary">Wedding Cakes</Link>
          </div>
        </div>
      </article>

      {/* ── JSON-LD ───────────────────────────────────────── */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: TITLE,
            description: DESCRIPTION,
            image: "https://www.morenobakery.com/images/story/centro-asturiano-wedding-cake-og.jpg",
            mainEntityOfPage: `https://www.morenobakery.com${PAGE_PATH}`,
            publisher: { "@type": "Bakery", name: "Moreno Bakery" },
            citation: ARTICLE_URL,
          }),
        }}
      />
    </>
  );
}
