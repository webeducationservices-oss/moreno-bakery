import Image from "next/image";
import Link from "next/link";
import styles from "../stories.module.css";

const ARTICLE_URL = "https://marrymetampabay.com/classic-spring-tampa-garden-club-wedding/";
const VENDOR_URL = "https://marrymetampabay.com/tampa-wedding-vendor/moreno-bakery/";
const PAGE_PATH = "/stories/marry-me-tampa-bay-tampa-garden-club-wedding";

const TITLE = "Featured on Marry Me Tampa Bay: A Dusty Blue Wedding at the Tampa Garden Club";
const DESCRIPTION =
  "Moreno Bakery made the four-tier dusty blue wedding cake for Alex and Riley's Valentine's Day wedding at the Tampa Garden Club, featured on Marry Me Tampa Bay.";

export const metadata = {
  title: { absolute: `${TITLE} | Moreno Bakery` },
  description: DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/images/story/tampa-garden-club-wedding-cake-og.jpg", width: 1200, height: 630 }],
  },
};

export default function TampaGardenClubWeddingPost() {
  return (
    <>
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className={styles.articleHero}>
        <Image
          src="/images/story/tampa-garden-club-wedding-cake-wide.webp"
          alt="Moreno Bakery's white and dusty blue tiered wedding cake at the Tampa Garden Club"
          width={1600}
          height={900}
          className={styles.articleHeroImage}
          priority
        />
        <div className={styles.articleHeroOverlay} />
        <div className={styles.articleHeroContent}>
          <span className={styles.tag}>Featured</span>
          <h1>
            Featured on Marry Me Tampa Bay: A Dusty Blue Wedding at the Tampa
            Garden Club
          </h1>
        </div>
      </section>

      {/* ── Article Body ──────────────────────────────────── */}
      <article className={styles.articleBody}>
        <p>
          Alex and Riley were married on Valentine’s Day, and Moreno Bakery
          made the cake and desserts for their reception at the Tampa Garden
          Club. Their wedding was featured on{" "}
          <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
            Marry Me Tampa Bay
          </a>
          .
        </p>
        <p>
          The day began with a traditional Catholic ceremony at Academy of the
          Holy Names, then moved to an indoor reception for 150 family and
          friends. The couple styled it with dusty blue and peach: garden
          roses, ranunculus, delphinium, and hydrangeas, bow-tie napkins, and
          gold-accented tables.
        </p>

        <figure style={{ margin: "var(--space-2xl) auto", maxWidth: "440px", textAlign: "center" }}>
          <Image
            src="/images/story/tampa-garden-club-wedding-cake.webp"
            alt="Four-tier white buttercream wedding cake with dusty blue piped swags and a gold M monogram topper on a gold stand, made by Moreno Bakery"
            width={800}
            height={1200}
            style={{ width: "100%", height: "auto", borderRadius: "var(--radius-lg)" }}
          />
          <figcaption style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "var(--space-sm)", lineHeight: 1.6 }}>
            Moreno Bakery’s four-tier cake at the Tampa Garden Club. Photo by
            Kristen Marie Photography, via{" "}
            <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
              Marry Me Tampa Bay
            </a>
            .
          </figcaption>
        </figure>

        <h2>A Classic Cake in Dusty Blue</h2>
        <p>
          The cake was four tiers of white buttercream with dusty blue piped
          swags and garlands on every tier, layered with vintage white piping.
          A gold “M” monogram sat on top, and the whole cake stood on a gold
          pedestal stand.
        </p>
        <p>
          The blue tied the cake straight into the wedding colors, and the
          gold matched the tables, so the cake looked designed for the room.
        </p>

        <div className={styles.pullQuote}>
          <p>
            The best wedding cakes pick up the colors of the day, so the cake
            table feels like part of the celebration.
          </p>
        </div>

        <h2>Planning a Wedding in the Tampa Bay Area?</h2>
        <p>
          See Moreno Bakery’s{" "}
          <a href={VENDOR_URL} target="_blank" rel="noopener noreferrer">
            vendor profile on Marry Me Tampa Bay
          </a>
          , read the full feature on{" "}
          <a href={ARTICLE_URL} target="_blank" rel="noopener noreferrer">
            Alex and Riley’s Tampa Garden Club wedding
          </a>
          , or start with a{" "}
          <Link href="/events/wedding-cakes/tastings">wedding cake tasting</Link>.
        </p>

        {/* ── CTA ─── */}
        <div className={styles.articleCta}>
          <h3>Planning Your Wedding Cake?</h3>
          <p>
            Tell us about your date, your venue, and your colors. We will help
            you plan a cake and dessert table that fits the day.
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
            image: "https://www.morenobakery.com/images/story/tampa-garden-club-wedding-cake-og.jpg",
            mainEntityOfPage: `https://www.morenobakery.com${PAGE_PATH}`,
            publisher: { "@type": "Bakery", name: "Moreno Bakery" },
            citation: ARTICLE_URL,
          }),
        }}
      />
    </>
  );
}
