"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";

const INQUIRY_TYPES = ["General", "Catering", "Wedding Cake", "Cake Order"];

const CAKE_SIZES = [
  { label: '8" Round', serves: "12–16", price: "$55" },
  { label: "1/4 Sheet", serves: "30–40", price: "$75" },
  { label: "1/2 Sheet", serves: "70–90", price: "$120" },
  { label: "Full Sheet", serves: "150–200", price: "$210" },
  { label: "Heart Shaped (Single Layer)", price: "$50" },
  { label: "Heart Shaped (Double Layer)", price: "$85" },
  { label: '6" Round', price: "$55" },
  { label: '6" Square', price: "$60" },
  { label: '8" Square', price: "$65" },
  { label: '10" Round', price: "$75" },
  { label: '10" Square', price: "$90" },
  { label: '12" Round', price: "$105" },
  { label: '12" Square', price: "$125" },
  { label: "Other", serves: "Custom" },
];

const CAKE_FLAVORS = ["Chocolate", "Vanilla", "Marble", "Coconut", "Carrot", "Red Velvet", "Lemon", "Pumpkin (Seasonal)"];

const FILLING_FLAVORS = [
  "Chocolate Mousse", "Dulce de Leche Mousse", "Strawberry Jam",
  "Fresh Strawberry (+$)", "Fresh Strawberry with Glaze (+$)", "Cream Cheese", "Raspberry Jam (+$)", "Cannoli (+$)",
  "Pina Colada Custard", "Vanilla Custard", "Vanilla Buttercream",
  "Chocolate Buttercream", "Whipped Cream",
  "Amaretto Custard (+$)", "Bacardi Custard (+$)", "Irish Cream Custard (+$)",
  "Chocolate Custard", "Coconut Custard", "Dulce de Leche Custard",
  "Frangelico Custard (+$)", "Kahlua Custard (+$)", "Strawberry Mousse",
  "German Chocolate (+$)", "Tiramisu (+$)",
  "Cherry (+$)", "Guava (+$)",
];

const ICING_FLAVORS = [
  "Vanilla Buttercream", "Chocolate Buttercream", "Whipped Cream",
  "Chocolate Whipped Cream", "Cream Cheese (+$)", "Fondant",
  "Amaretto Buttercream (+$)", "Bacardi Buttercream (+$)",
  "Lemon Buttercream", "Mocha Buttercream", "Nutella Buttercream",
  "Peanut Butter Buttercream (+$)", "Kahlua Chocolate Whipped Cream (+$)",
];

const PICKUP_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const WEDDING_STEPS = [
  { id: 1, label: "About You", icon: "💍" },
  { id: 2, label: "Your Wedding", icon: "🎉" },
  { id: 3, label: "Your Dream Cake", icon: "🎂" },
];

const CAKE_STYLES = [
  "Traditional Tiered",
  "Modern / Minimalist",
  "Rustic / Naked Cake",
  "Floral Decorated",
  "Fondant Sculpted",
  "Cupcake Tower",
  "Dessert Table / Assorted",
  "Not sure yet — help me decide!",
];

// ── Shared upload helpers ──────────────────────────────────────────
// Read a File as base64 (no data: prefix) — the format form-notify expects.
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const r = String(reader.result || "");
      const i = r.indexOf(",");
      resolve(i >= 0 ? r.slice(i + 1) : r);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Downscale/compress common image types client-side so the base64 payload
// stays under Vercel's 4.5MB serverless body limit. HEIC and others fall back
// to raw base64 (guarded by a size check in the uploader).
async function compressImage(file, maxDim = 1400, quality = 0.8) {
  if (!/image\/(jpeg|jpg|png|webp)/i.test(file.type)) return fileToBase64(file);
  const dataUrl = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  const img = await new Promise((res, rej) => {
    const im = new window.Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = dataUrl;
  });
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(img, 0, 0, width, height);
  const out = canvas.toDataURL("image/jpeg", quality);
  return out.slice(out.indexOf(",") + 1);
}

// Turns the chosen photos into the fields sent with the form (first photo
// uses the original photo_base64 field; extras are photo_base64_2 / _3).
function photoFields(data) {
  const photos = data.photos || [];
  const out = { photo_base64: photos[0] ? photos[0].b64 : "" };
  if (photos[1]) out.photo_base64_2 = photos[1].b64;
  if (photos[2]) out.photo_base64_3 = photos[2].b64;
  return out;
}

// Reusable inspiration-photo uploader. Writes base64 to data.photo_base64
// (the field form-notify uploads to the lead) + a filename to data.photo_name.
function InspirationPhoto({ data, update, label = "Add an inspiration photo (optional)" }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const photos = data.photos || [];
  const MAX_PHOTOS = 3;
  async function onFile(e) {
    const files = Array.from((e.target.files) || []);
    e.target.value = "";
    if (!files.length) return;
    setErr("");
    const room = MAX_PHOTOS - photos.length;
    let notice = "";
    if (files.length > room) notice = `You can add up to ${MAX_PHOTOS} photos, so only the first ${room} were added.`;
    setBusy(true);
    const next = [...photos];
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) { notice = "Please choose image files (JPG, PNG, or HEIC)."; continue; }
      if (file.size > 15 * 1024 * 1024) { notice = `"${file.name}" is too large — please pick photos under 15MB.`; continue; }
      try {
        const b64 = await compressImage(file);
        const total = next.reduce((s, p) => s + p.b64.length, 0) + b64.length;
        if (total > 4_000_000) { notice = "Those photos are too large to send together — please choose smaller images."; continue; }
        next.push({ name: file.name, b64 });
      } catch {
        notice = "We couldn't read one of those files — please try another image.";
      }
    }
    update("photos", next);
    setErr(notice);
    setBusy(false);
  }
  function removePhoto(i) { update("photos", photos.filter((_, idx) => idx !== i)); setErr(""); }
  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      {photos.map((p, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", padding: "10px 12px", border: "1px solid #e2d9cf", borderRadius: "8px", background: "#faf7f3", marginBottom: "8px" }}>
          <span style={{ fontSize: "0.9rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📎 {p.name}</span>
          <button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: "1rem", color: "#888", flexShrink: 0 }}>✕</button>
        </div>
      ))}
      {photos.length < MAX_PHOTOS && (
        <>
          <input ref={fileRef} type="file" accept="image/*" multiple onChange={onFile} disabled={busy} style={{ display: "none" }} />
          <button type="button" className="btn btn-secondary" style={{ width: "100%" }} onClick={() => fileRef.current && fileRef.current.click()} disabled={busy}>
            📷 {photos.length ? "Add Another Photo" : "Select a Photo"}
          </button>
          <p style={{ fontSize: "0.85rem", color: "#6a6560", marginTop: "6px" }}>Tap &quot;Select a Photo&quot; to choose from your phone&apos;s photos. You can add up to 3 photos ({photos.length} of 3 added).</p>
        </>
      )}
      {busy && <p style={{ color: "#6a6560", fontSize: "0.85rem", marginTop: "6px" }}>Processing photo…</p>}
      {err && <p style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: "6px" }}>{err}</p>}
    </div>
  );
}

// Tell the page when the customer moves to another step, so it can bring the
// top of the form back into view (Next sits at the bottom of a tall step).
function useStepReveal(step, onStepChange) {
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    if (onStepChange) onStepChange();
  }, [step, onStepChange]);
}

function WeddingCakeForm({ onSubmit, sending, onStepChange }) {
  const [step, setStep] = useState(1);
  useStepReveal(step, onStepChange);
  const [data, setData] = useState({
    partner1: "",
    partner2: "",
    phone: "",
    email: "",
    weddingDate: "",
    coordinator: "",
    guestCount: "",
    cakeStyle: "",
    designIdea: "",
    budget: "",
    saveTopTier: "",
    venue: "",
    venueCity: "",
    venueZip: "",
    delivery: "",
    sameSpace: "",
    weddingTime: "",
    cakeCutTime: "",
    cocktailHour: "",
    photo_base64: "",
    photo_name: "",
    _honey: "",
  });

  function update(field, value) {
    setData((prev) => ({ ...prev, [field]: value }));
  }

  function nextStep() {
    setStep((s) => Math.min(s + 1, 3));
  }

  function prevStep() {
    setStep((s) => Math.max(s - 1, 1));
  }

  // Reception must be in Florida (FL ZIP codes run 32003–34997)
  const venueZipOk = /^3[2-4]\d{3}$/.test(data.venueZip);
  const venueIncomplete = !data.venue.trim() || !data.venueCity.trim() || !venueZipOk;

  function handleSubmit(e) {
    e.preventDefault();
    const message = [
      `Partner 1: ${data.partner1}`,
      `Partner 2: ${data.partner2}`,
      `Wedding Date: ${data.weddingDate}`,
      `Guest Count: ${data.guestCount}`,
      `Coordinator: ${data.coordinator || "N/A"}`,
      `Venue: ${data.venue}, ${data.venueCity}, FL ${data.venueZip}`,
      `Same Space: ${data.sameSpace}`,
      `Wedding Time: ${data.weddingTime}`,
      `Cake Cut Time: ${data.cakeCutTime}`,
      `Cocktail Hour: ${data.cocktailHour}`,
      `Cake Style: ${data.cakeStyle}`,
      `Design Idea: ${data.designIdea || "None yet"}`,
      `Budget: ${data.budget || "Not specified"}`,
      `Save Top Tier: ${data.saveTopTier}`,
      `Delivery: ${data.delivery}`,
    ].join("\n");

    onSubmit({
      site_slug: "moreno-bakery",
      form_type: "wedding",
      name: `${data.partner1} & ${data.partner2}`,
      email: data.email,
      phone: data.phone,
      inquiry_type: "Wedding",
      message,
      ...photoFields(data),
      _honey: data._honey,
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input type="text" name="_honey" style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={data._honey} onChange={(e) => update("_honey", e.target.value)} />

      {/* Step indicator */}
      <div className={styles.stepIndicator}>
        {WEDDING_STEPS.map((s) => (
          <button
            type="button"
            key={s.id}
            className={`${styles.stepDot} ${step === s.id ? styles.stepDotActive : ""} ${step > s.id ? styles.stepDotDone : ""}`}
            onClick={() => setStep(s.id)}
          >
            <span className={styles.stepIcon}>{step > s.id ? "✓" : s.icon}</span>
            <span className={styles.stepLabel}>{s.label}</span>
          </button>
        ))}
        <div className={styles.stepLine}>
          <div className={styles.stepLineFill} style={{ width: `${((step - 1) / 2) * 100}%` }} />
        </div>
      </div>

      {/* Step 1: About You */}
      {step === 1 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Let&apos;s start with the happy couple!</h3>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-partner1" className="form-label">Partner 1 Name</label>
              <input type="text" id="w-partner1" className="form-input" required value={data.partner1} onChange={(e) => update("partner1", e.target.value)} placeholder="First & last name" />
            </div>
            <div className="form-group">
              <label htmlFor="w-partner2" className="form-label">Partner 2 Name</label>
              <input type="text" id="w-partner2" className="form-input" required value={data.partner2} onChange={(e) => update("partner2", e.target.value)} placeholder="First & last name" />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-phone" className="form-label">Phone Number</label>
              <input type="tel" id="w-phone" className="form-input" required value={data.phone} onChange={(e) => update("phone", e.target.value)} placeholder="(813) 555-1234" />
            </div>
            <div className="form-group">
              <label htmlFor="w-email" className="form-label">Email</label>
              <input type="email" id="w-email" className="form-input" required value={data.email} onChange={(e) => update("email", e.target.value)} placeholder="you@email.com" />
            </div>
          </div>
          <div className={styles.stepNav}>
            <div />
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.partner1 || !data.email || !data.phone}>
              Next: Your Wedding →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Your Wedding */}
      {step === 2 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Tell us about the big day!</h3>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-date" className="form-label">Wedding Date</label>
              <input type="date" id="w-date" className="form-input" required value={data.weddingDate} onChange={(e) => update("weddingDate", e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="w-guests" className="form-label">How many guests?</label>
              <select id="w-guests" className="form-input" required value={data.guestCount} onChange={(e) => update("guestCount", e.target.value)}>
                <option value="">Select a range</option>
                <option value="Under 50">Under 50</option>
                <option value="50–100">50 – 100</option>
                <option value="100–150">100 – 150</option>
                <option value="150–200">150 – 200</option>
                <option value="200–300">200 – 300</option>
                <option value="300+">300+</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="w-venue" className="form-label">Where is your reception? (Florida only)</label>
            <input type="text" id="w-venue" className="form-input" required value={data.venue} onChange={(e) => update("venue", e.target.value)} placeholder="Venue name and street address" />
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-city" className="form-label">City</label>
              <input type="text" id="w-city" className="form-input" required value={data.venueCity} onChange={(e) => update("venueCity", e.target.value)} placeholder="e.g. Tampa" />
            </div>
            <div className="form-group">
              <label htmlFor="w-state" className="form-label">State</label>
              <input type="text" id="w-state" className="form-input" value="Florida" readOnly disabled />
            </div>
            <div className="form-group">
              <label htmlFor="w-zip" className="form-label">ZIP Code</label>
              <input type="text" id="w-zip" className="form-input" required inputMode="numeric" maxLength={5} value={data.venueZip} onChange={(e) => update("venueZip", e.target.value.replace(/\D/g, ""))} placeholder="33511" />
            </div>
          </div>
          {data.venueZip.length === 5 && !venueZipOk && (
            <p role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: "-8px", marginBottom: "var(--space-md)" }}>
              Receptions must be in Florida. Please enter a Florida ZIP code.
            </p>
          )}
          <div className="form-group">
            <label htmlFor="w-coordinator" className="form-label">Wedding Coordinator (if any)</label>
            <input type="text" id="w-coordinator" className="form-input" value={data.coordinator} onChange={(e) => update("coordinator", e.target.value)} placeholder="Name (optional)" />
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-time" className="form-label">Wedding Time</label>
              <input type="time" id="w-time" className="form-input" value={data.weddingTime} onChange={(e) => update("weddingTime", e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="w-caketime" className="form-label">Cake Cutting Time</label>
              <input type="time" id="w-caketime" className="form-input" value={data.cakeCutTime} onChange={(e) => update("cakeCutTime", e.target.value)} />
            </div>
          </div>

          <div className={styles.yesNoRow}>
            <div className={styles.yesNoGroup}>
              <span className={styles.yesNoLabel}>Same venue for ceremony &amp; reception?</span>
              <div className={styles.yesNoButtons}>
                <button type="button" className={`${styles.yesNoBtn} ${data.sameSpace === "Yes" ? styles.yesNoBtnActive : ""}`} onClick={() => update("sameSpace", "Yes")}>Yes</button>
                <button type="button" className={`${styles.yesNoBtn} ${data.sameSpace === "No" ? styles.yesNoBtnActive : ""}`} onClick={() => update("sameSpace", "No")}>No</button>
              </div>
            </div>
            <div className={styles.yesNoGroup}>
              <span className={styles.yesNoLabel}>Is there a cocktail hour?</span>
              <div className={styles.yesNoButtons}>
                <button type="button" className={`${styles.yesNoBtn} ${data.cocktailHour === "Yes" ? styles.yesNoBtnActive : ""}`} onClick={() => update("cocktailHour", "Yes")}>Yes</button>
                <button type="button" className={`${styles.yesNoBtn} ${data.cocktailHour === "No" ? styles.yesNoBtnActive : ""}`} onClick={() => update("cocktailHour", "No")}>No</button>
              </div>
            </div>
          </div>

          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.weddingDate || !data.guestCount || venueIncomplete}>
              Next: Your Dream Cake →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Your Dream Cake */}
      {step === 3 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Now for the fun part — your cake!</h3>

          <div className="form-group">
            <label className="form-label">Wedding Cake Starting Prices</label>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: "0.9rem", color: "#6a6560", lineHeight: 1.8 }}>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Round Wedding Cakes</span><strong>Start at $5.75/serving</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Square Wedding Cakes</span><strong>Start at $7/serving</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Round Fondant Wedding Cakes</span><strong>Start at $8.50/serving</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Square Fondant Wedding Cakes</span><strong>Start at $10.25/serving</strong></li>
            </ul>
          </div>

          <div className="form-group">
            <label className="form-label">Optional Add-Ons (additional cost)</label>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: "0.9rem", color: "#6a6560", lineHeight: 1.8 }}>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Edible Image</span><strong>$10 per image</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Quilt or Paint</span><strong>$25 &amp; up per tier</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Pearls</span><strong>$5 per tier</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Ribbon or Bling</span><strong>$5 per tier</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Dress Bow</span><strong>$10</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Present Bow</span><strong>$20</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Confetti Cake</span><strong>$5/layer</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Colored Cake</span><strong>$5/layer</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Small Fondant Letter</span><strong>$3/ea</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Large Fondant Letter</span><strong>$5/ea</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Large Fondant Number</span><strong>$5/ea</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>3–4&quot; Fondant Animal</span><strong>$60 &amp; up</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>5–6&quot; Fondant Animal</span><strong>$80 &amp; up</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Fondant Legos</span><strong>$3/each</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Mickey Ears</span><strong>$10</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>Grad Cap &amp; Diploma</span><strong>$10</strong></li>
              <li style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)" }}><span>1/2&quot; Thick Boards</span><strong>$5 &amp; up</strong></li>
            </ul>
          </div>

          <div className="form-group">
            <label className="form-label">What kind of cake are you interested in?</label>
            <div className={styles.cakeStyleGrid}>
              {CAKE_STYLES.map((style) => (
                <button
                  type="button"
                  key={style}
                  className={`${styles.cakeStyleBtn} ${data.cakeStyle === style ? styles.cakeStyleBtnActive : ""}`}
                  onClick={() => update("cakeStyle", style)}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="w-design" className="form-label">Tell us about your vision — what you love, what to avoid, and what you&apos;re looking for</label>
            <textarea id="w-design" className="form-input form-textarea" rows={3} value={data.designIdea} onChange={(e) => update("designIdea", e.target.value)} placeholder="Colors, style, Pinterest links, must-haves, and anything you'd rather not have..." />
          </div>

          <InspirationPhoto data={data} update={update} label="Share an inspiration photo (optional)" />

          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="w-budget" className="form-label">Do you have a budget in mind?</label>
              <select id="w-budget" className="form-input" value={data.budget} onChange={(e) => update("budget", e.target.value)}>
                <option value="">Select a range</option>
                <option value="Under $300">Under $300</option>
                <option value="$300–$500">$300 – $500</option>
                <option value="$500–$800">$500 – $800</option>
                <option value="$800–$1,200">$800 – $1,200</option>
                <option value="$1,200+">$1,200+</option>
                <option value="Not sure yet">Not sure yet</option>
              </select>
            </div>
            <div className={styles.yesNoGroup} style={{ alignSelf: "end", paddingBottom: "var(--space-md)" }}>
              <span className={styles.yesNoLabel}>Save the top tier?</span>
              <div className={styles.yesNoButtons}>
                <button type="button" className={`${styles.yesNoBtn} ${data.saveTopTier === "Yes" ? styles.yesNoBtnActive : ""}`} onClick={() => update("saveTopTier", "Yes")}>Yes</button>
                <button type="button" className={`${styles.yesNoBtn} ${data.saveTopTier === "No" ? styles.yesNoBtnActive : ""}`} onClick={() => update("saveTopTier", "No")}>No</button>
              </div>
            </div>
          </div>

          <div className={styles.yesNoGroup}>
            <span className={styles.yesNoLabel}>Do you want delivery to the venue?</span>
            <div className={styles.yesNoButtons}>
              <button type="button" className={`${styles.yesNoBtn} ${data.delivery === "Yes" ? styles.yesNoBtnActive : ""}`} onClick={() => update("delivery", "Yes")}>Yes</button>
              <button type="button" className={`${styles.yesNoBtn} ${data.delivery === "No" ? styles.yesNoBtnActive : ""}`} onClick={() => update("delivery", "No")}>No</button>
            </div>
          </div>

          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="submit" className="btn btn-primary btn-lg" disabled={sending || !data.cakeStyle}>
              {sending ? "Sending..." : "Send My Cake Inquiry 🎂"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

const CAKE_ORDER_STEPS = [
  { id: 1, label: "Your Info", icon: "📋" },
  { id: 2, label: "Your Cake", icon: "🎂" },
  { id: 3, label: "Design", icon: "🎨" },
];

// Builds the list of allowed pickup times (every 15 minutes) for the chosen day.
function pickupTimeOptions(isSunday) {
  const start = isSunday ? 9 * 60 : 7 * 60;
  const end = isSunday ? 15 * 60 + 55 : 18 * 60 + 55;
  const options = [];
  const slots = [];
  for (let m = start; m <= end; m += 15) slots.push(m);
  if (slots[slots.length - 1] !== end) slots.push(end);
  for (const m of slots) {
    const h24 = Math.floor(m / 60);
    const min = m % 60;
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    options.push({
      value: `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
      label: `${h12}:${String(min).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`,
    });
  }
  return options;
}

// Earliest allowed pickup date: 3 days after today (YYYY-MM-DD, local time).
function earliestPickupDate() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function CakeOrderForm({ onSubmit, sending, onStepChange }) {
  const [step, setStep] = useState(1);
  useStepReveal(step, onStepChange);
  const [data, setData] = useState({
    name: "", phone: "", email: "",
    pickupDate: "", pickupTime: "",
    pickupType: "",
    deliveryVenue: "", deliveryCity: "", deliveryZip: "",
    cakeSize: "", cakeServes: "", cakeFlavor: "",
    fillingFlavor: "", icingFlavor: "",
    colors: "", designInfo: "", cakeMessage: "", topperLink: "",
    photo_base64: "", photo_name: "",
    _honey: "",
  });

  function update(field, value) {
    setData((prev) => ({ ...prev, [field]: value }));
  }

  function nextStep() { setStep((s) => Math.min(s + 1, 3)); }
  function prevStep() { setStep((s) => Math.max(s - 1, 1)); }

  // Pickup hours: Mon–Sat 7:00 AM – 6:45 PM, Sunday 9:00 AM – 3:45 PM
  const isSunday = data.pickupDate ? new Date(`${data.pickupDate}T00:00:00`).getDay() === 0 : false;
  const timeMin = isSunday ? "09:00" : "07:00";
  const timeMax = isSunday ? "15:55" : "18:55";
  const timeHoursLabel = isSunday ? "Sunday: 9:00 AM – 3:55 PM" : "Mon–Sat: 7:00 AM – 6:55 PM";
  const timeOutOfRange = !!data.pickupTime && (data.pickupTime < timeMin || data.pickupTime > timeMax);
  const minPickupDate = earliestPickupDate();
  const dateTooSoon = !!data.pickupDate && data.pickupDate < minPickupDate;
  // Delivery must be within Florida (FL ZIP codes run 32003–34997)
  const zipOk = /^3[2-4]\d{3}$/.test(data.deliveryZip);
  const deliveryIncomplete = data.pickupType === "Delivery" && (!data.deliveryVenue.trim() || !data.deliveryCity.trim() || !zipOk);

  function handleSubmit(e) {
    e.preventDefault();
    const message = [
      `Pickup Date: ${data.pickupDate}`,
      `Pickup Time: ${data.pickupTime}`,
      `Pickup Type: ${data.pickupType}`,
      ...(data.pickupType === "Delivery" ? [`Delivery Location: ${data.deliveryVenue}, ${data.deliveryCity}, FL ${data.deliveryZip}`] : []),
      `Cake Size: ${data.cakeSize}${data.cakeSize === "Other" && data.cakeServes ? ` (needs to serve ${data.cakeServes})` : ""}`,
      `Cake Flavor: ${data.cakeFlavor}`,
      `Filling: ${data.fillingFlavor}`,
      `Icing: ${data.icingFlavor}`,
      `Colors: ${data.colors || "N/A"}`,
      `Design Info: ${data.designInfo || "N/A"}`,
      `Message on Cake: ${data.cakeMessage || "None"}`,
      `Custom Topper: ${data.topperLink || "None"}`,
    ].join("\n");

    onSubmit({
      site_slug: "moreno-bakery",
      form_type: "cake-order",
      name: data.name,
      email: data.email,
      phone: data.phone,
      inquiry_type: "Cake Order",
      message,
      ...photoFields(data),
      _honey: data._honey,
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input type="text" name="_honey" style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={data._honey} onChange={(e) => update("_honey", e.target.value)} />

      <div className={styles.stepIndicator}>
        {CAKE_ORDER_STEPS.map((s) => (
          <button type="button" key={s.id} className={`${styles.stepDot} ${step === s.id ? styles.stepDotActive : ""} ${step > s.id ? styles.stepDotDone : ""}`} onClick={() => setStep(s.id)}>
            <span className={styles.stepIcon}>{step > s.id ? "✓" : s.icon}</span>
            <span className={styles.stepLabel}>{s.label}</span>
          </button>
        ))}
        <div className={styles.stepLine}>
          <div className={styles.stepLineFill} style={{ width: `${((step - 1) / 2) * 100}%` }} />
        </div>
      </div>

      {/* Step 1: Your Info */}
      {step === 1 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Who is this cake for?</h3>
          <div className="form-group">
            <label htmlFor="co-name" className="form-label">Your Name</label>
            <input type="text" id="co-name" className="form-input" required value={data.name} onChange={(e) => update("name", e.target.value)} placeholder="First & last name" />
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="co-phone" className="form-label">Phone Number</label>
              <input type="tel" id="co-phone" className="form-input" required value={data.phone} onChange={(e) => update("phone", e.target.value)} placeholder="(813) 555-1234" />
            </div>
            <div className="form-group">
              <label htmlFor="co-email" className="form-label">Email</label>
              <input type="email" id="co-email" className="form-input" required value={data.email} onChange={(e) => update("email", e.target.value)} placeholder="you@email.com" />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="co-date" className="form-label">Pickup / Delivery Date</label>
              <input type="date" id="co-date" className="form-input" required min={minPickupDate} value={data.pickupDate} onChange={(e) => setData((prev) => ({ ...prev, pickupDate: e.target.value, pickupTime: "" }))} />
              <p style={{ fontSize: "0.85rem", color: "#6a6560", marginTop: "6px" }}>Orders need at least 3 days&apos; notice. The next 3 days are not available on the calendar.</p>
              {dateTooSoon && (
                <p role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", fontWeight: 600, marginTop: "6px" }}>
                  Sorry, we need at least 3 days&apos; notice. Please choose a date on or after {new Date(`${minPickupDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.
                </p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="co-time" className="form-label">Pickup Time ({timeHoursLabel})</label>
              <select id="co-time" className="form-input" value={data.pickupTime} onChange={(e) => update("pickupTime", e.target.value)}>
                <option value="">Select a time</option>
                {pickupTimeOptions(isSunday).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">How are you getting it?</label>
            <div className={styles.yesNoButtons} style={{ gap: "var(--space-xs)" }}>
              {["In-Bakery Pickup", "Delivery"].map((opt) => (
                <button type="button" key={opt} className={`${styles.yesNoBtn} ${data.pickupType === opt ? styles.yesNoBtnActive : ""}`} onClick={() => update("pickupType", opt)}>
                  {opt}
                </button>
              ))}
            </div>
            {data.pickupType === "Delivery" && (
              <p role="note" style={{ color: "#b3261e", fontSize: "0.9rem", fontWeight: 600, marginTop: "var(--space-sm)" }}>
                Delivery has its own separate fee, which will be added to the price of the order at the time the order is placed. The price is unique to every customer, depending on delivery location and order.
              </p>
            )}
            {data.pickupType === "Delivery" && (
              <div style={{ marginTop: "var(--space-md)" }}>
                <div className="form-group">
                  <label htmlFor="co-venue" className="form-label">Delivery Location / Venue (Florida only)</label>
                  <input type="text" id="co-venue" className="form-input" required value={data.deliveryVenue} onChange={(e) => update("deliveryVenue", e.target.value)} placeholder="Venue name and street address" />
                </div>
                <div className={styles.formRow}>
                  <div className="form-group">
                    <label htmlFor="co-city" className="form-label">City</label>
                    <input type="text" id="co-city" className="form-input" required value={data.deliveryCity} onChange={(e) => update("deliveryCity", e.target.value)} placeholder="e.g. Tampa" />
                  </div>
                  <div className="form-group">
                    <label htmlFor="co-state" className="form-label">State</label>
                    <input type="text" id="co-state" className="form-input" value="Florida" readOnly disabled />
                  </div>
                  <div className="form-group">
                    <label htmlFor="co-zip" className="form-label">ZIP Code</label>
                    <input type="text" id="co-zip" className="form-input" required inputMode="numeric" maxLength={5} value={data.deliveryZip} onChange={(e) => update("deliveryZip", e.target.value.replace(/\D/g, ""))} placeholder="33511" />
                  </div>
                </div>
                {data.deliveryZip.length === 5 && !zipOk && (
                  <p role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: "-8px" }}>
                    Delivery is only available to locations in Florida. Please enter a Florida ZIP code.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className={styles.stepNav}>
            <div />
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.name || !data.email || !data.phone || !data.pickupDate || dateTooSoon || timeOutOfRange || deliveryIncomplete}>
              Next: Your Cake →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Your Cake */}
      {step === 2 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Build your perfect cake!</h3>

          <div className="form-group">
            <label className="form-label">Cake Size</label>
            <p style={{ fontSize: "0.85rem", color: "#6a6560", marginBottom: "var(--space-sm)" }}>Prices shown are starting prices. Non-standard sizes require 2 days&apos; notice.</p>
            <div className={styles.cakeStyleGrid}>
              {CAKE_SIZES.map((size) => (
                <button type="button" key={size.label} className={`${styles.cakeStyleBtn} ${data.cakeSize === size.label ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("cakeSize", size.label)}>
                  <strong>{size.label}</strong>
                  <br />
                  {size.price && <small>From {size.price}<br /></small>}
                  {size.serves && <small>Serves {size.serves}</small>}
                </button>
              ))}
            </div>
          </div>

          {data.cakeSize === "Other" && (
            <div className="form-group">
              <label htmlFor="co-serves" className="form-label">How many people do you need to serve?</label>
              <input type="number" id="co-serves" min="1" className="form-input" required value={data.cakeServes} onChange={(e) => update("cakeServes", e.target.value)} placeholder="e.g. 60" />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Cake Flavor</label>
            <div className={styles.cakeStyleGrid}>
              {CAKE_FLAVORS.map((f) => (
                <button type="button" key={f} className={`${styles.cakeStyleBtn} ${data.cakeFlavor === f ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("cakeFlavor", f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Filling Flavor</label>
            <div className={styles.cakeStyleGrid}>
              {FILLING_FLAVORS.map((f) => (
                <button type="button" key={f} className={`${styles.cakeStyleBtn} ${data.fillingFlavor === f ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("fillingFlavor", f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Icing Flavor</label>
            <div className={styles.cakeStyleGrid}>
              {ICING_FLAVORS.map((f) => (
                <button type="button" key={f} className={`${styles.cakeStyleBtn} ${data.icingFlavor === f ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("icingFlavor", f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.cakeSize || !data.cakeFlavor || (data.cakeSize === "Other" && !data.cakeServes)}>
              Next: Design →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Design */}
      {step === 3 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Make it yours!</h3>

          <div className="form-group">
            <label htmlFor="co-colors" className="form-label">What colors would you like?</label>
            <input type="text" id="co-colors" className="form-input" value={data.colors} onChange={(e) => update("colors", e.target.value)} placeholder="e.g. Pink and gold, Blue ombre, etc." />
          </div>

          <div className="form-group">
            <label htmlFor="co-design" className="form-label">Design details — what you like, what to avoid, and what you&apos;re looking for</label>
            <textarea id="co-design" className="form-input form-textarea" rows={3} value={data.designInfo} onChange={(e) => update("designInfo", e.target.value)} placeholder="Theme, decorations, the occasion, Pinterest ideas, must-haves..." />
          </div>

          <InspirationPhoto data={data} update={update} label="Share an inspiration photo (optional)" />

          <div className="form-group">
            <label htmlFor="co-topper" className="form-label">Custom topper (optional)</label>
            <input type="text" id="co-topper" className="form-input" value={data.topperLink === "Bringing my own toppers" ? "" : data.topperLink} disabled={data.topperLink === "Bringing my own toppers"} onChange={(e) => update("topperLink", e.target.value)} placeholder="Paste a link or describe the topper you'd like" />
            <p style={{ fontSize: "0.85rem", color: "#6a6560", marginTop: "12px", lineHeight: 1.6 }}>
              If you would like us to order your topper through the bakery, the price of the topper will be added to the price of your cake. Please make sure your topper can be delivered within the time frame of your cake order.
            </p>
            <label htmlFor="co-topper-own" style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "32px", marginBottom: "28px", fontSize: "0.95rem", cursor: "pointer" }}>
              <input type="checkbox" id="co-topper-own" checked={data.topperLink === "Bringing my own toppers"} onChange={(e) => update("topperLink", e.target.checked ? "Bringing my own toppers" : "")} />
              Bringing my own toppers
            </label>
            <p style={{ fontSize: "0.85rem", color: "#6a6560", marginTop: "0", lineHeight: 1.7 }}>
              You may buy your own <strong style={{ marginRight: "0.25em" }}>toppers</strong> and bring them into the bakery before your pickup date to be added to your cake with no extra fee. If you are bringing your own topper, just select &quot;Bringing my own toppers&quot; instead of pasting a link.
            </p>
          </div>

          <div className="form-group">
            <label htmlFor="co-message" className="form-label">Message on the cake</label>
            <input type="text" id="co-message" className="form-input" value={data.cakeMessage} onChange={(e) => update("cakeMessage", e.target.value)} placeholder='e.g. "Happy Birthday Sarah!"' />
          </div>

          <div className={styles.orderSummary}>
            <h4>Your Cake Summary</h4>
            <div className={styles.summaryGrid}>
              {data.cakeSize && <div><strong>Size:</strong> {data.cakeSize}</div>}
              {data.cakeFlavor && <div><strong>Flavor:</strong> {data.cakeFlavor}</div>}
              {data.fillingFlavor && <div><strong>Filling:</strong> {data.fillingFlavor}</div>}
              {data.icingFlavor && <div><strong>Icing:</strong> {data.icingFlavor}</div>}
              {data.pickupDate && <div><strong>Date:</strong> {data.pickupDate}</div>}
              {data.pickupType && <div><strong>Pickup:</strong> {data.pickupType}</div>}
            </div>
          </div>

          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="submit" className="btn btn-primary btn-lg" disabled={sending}>
              {sending ? "Sending..." : "Submit Cake Order 🎂"}
            </button>
          </div>
          <p style={{ marginTop: "var(--space-md)", fontSize: "0.85rem", color: "#6a6560", textAlign: "center" }}>
            Please note: this form is not a finished order form. Submitting it does not complete or guarantee your order. We&apos;ll contact you to confirm the details. Make sure all your information is correct before submitting this form or else we may be unable to contact you.
          </p>
        </div>
      )}
    </form>
  );
}

const CATERING_INQUIRY_STEPS = [
  { id: 1, label: "Your Event", icon: "📅" },
  { id: 2, label: "The Food", icon: "🍽️" },
  { id: 3, label: "Your Vision", icon: "✨" },
];

const CATERING_EVENT_TYPES = [
  "Office / Corporate", "Birthday Party", "Shower / Baby Shower", "Graduation",
  "Family Gathering", "Wedding / Rehearsal", "School / Church", "Other",
];

const CATERING_MEAL_STYLES = [
  "Cuban Favorites", "Mix of Everything", "Sandwich Trays", "Finger Foods",
  "Breakfast / Brunch", "Desserts & Sweets", "Not sure — suggest for me",
];

const CATERING_BUDGETS = ["Budget-friendly", "Balanced", "All out", "Not sure yet"];

function CateringInquiryForm({ onSubmit, sending, onStepChange }) {
  const [step, setStep] = useState(1);
  useStepReveal(step, onStepChange);
  const [data, setData] = useState({
    name: "", phone: "", email: "",
    eventType: "", eventDate: "", guestCount: "",
    mealStyle: "", budget: "", serviceType: "", venue: "",
    deliveryVenue: "", deliveryCity: "", deliveryZip: "",
    dietary: "", vision: "",
    photo_base64: "", photo_name: "",
    _honey: "",
  });

  function update(field, value) { setData((prev) => ({ ...prev, [field]: value })); }
  function nextStep() { setStep((s) => Math.min(s + 1, 3)); }
  function prevStep() { setStep((s) => Math.max(s - 1, 1)); }

  // Delivery must be within Florida (FL ZIP codes run 32003–34997)
  const zipOk = /^3[2-4]\d{3}$/.test(data.deliveryZip);
  const deliveryIncomplete = data.serviceType === "Delivery" && (!data.deliveryVenue.trim() || !data.deliveryCity.trim() || !zipOk);

  function handleSubmit(e) {
    e.preventDefault();
    const message = [
      `Event Type: ${data.eventType}`,
      `Event Date: ${data.eventDate || "Not specified"}`,
      `Guest Count: ${data.guestCount}`,
      `Meal Style: ${data.mealStyle || "Open to suggestions"}`,
      `Budget: ${data.budget || "Not specified"}`,
      `Service: ${data.serviceType || "Not specified"}`,
      ...(data.serviceType === "Delivery"
        ? [`Delivery Location: ${data.deliveryVenue}, ${data.deliveryCity}, FL ${data.deliveryZip}`]
        : [`Venue / Location: ${data.venue || "N/A"}`]),
      `Dietary Needs: ${data.dietary || "None"}`,
      `Vision / Notes: ${data.vision || "None"}`,
    ].join("\n");

    onSubmit({
      site_slug: "moreno-bakery",
      form_type: "catering",
      name: data.name,
      email: data.email,
      phone: data.phone,
      inquiry_type: "Catering",
      message,
      ...photoFields(data),
      _honey: data._honey,
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input type="text" name="_honey" style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={data._honey} onChange={(e) => update("_honey", e.target.value)} />

      <div className={styles.stepIndicator}>
        {CATERING_INQUIRY_STEPS.map((s) => (
          <button type="button" key={s.id} className={`${styles.stepDot} ${step === s.id ? styles.stepDotActive : ""} ${step > s.id ? styles.stepDotDone : ""}`} onClick={() => setStep(s.id)}>
            <span className={styles.stepIcon}>{step > s.id ? "✓" : s.icon}</span>
            <span className={styles.stepLabel}>{s.label}</span>
          </button>
        ))}
        <div className={styles.stepLine}>
          <div className={styles.stepLineFill} style={{ width: `${((step - 1) / 2) * 100}%` }} />
        </div>
      </div>

      {/* Step 1: Your Event */}
      {step === 1 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Tell us about your event!</h3>
          <div className="form-group">
            <label htmlFor="ci-name" className="form-label">Your Name</label>
            <input type="text" id="ci-name" className="form-input" required value={data.name} onChange={(e) => update("name", e.target.value)} placeholder="First & last name" />
          </div>
          <div className={styles.formRow}>
            <div className="form-group">
              <label htmlFor="ci-phone" className="form-label">Phone Number</label>
              <input type="tel" id="ci-phone" className="form-input" required value={data.phone} onChange={(e) => update("phone", e.target.value)} placeholder="(813) 555-1234" />
            </div>
            <div className="form-group">
              <label htmlFor="ci-email" className="form-label">Email</label>
              <input type="email" id="ci-email" className="form-input" required value={data.email} onChange={(e) => update("email", e.target.value)} placeholder="you@email.com" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">What kind of event is it?</label>
            <div className={styles.cakeStyleGrid}>
              {CATERING_EVENT_TYPES.map((t) => (
                <button type="button" key={t} className={`${styles.cakeStyleBtn} ${data.eventType === t ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("eventType", t)}>{t}</button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="ci-date" className="form-label">Event Date</label>
            <input type="date" id="ci-date" className="form-input" value={data.eventDate} onChange={(e) => update("eventDate", e.target.value)} />
          </div>
          <div className={styles.stepNav}>
            <div />
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.name || !data.email || !data.phone || !data.eventType}>
              Next: The Food →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: The Food */}
      {step === 2 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Let&apos;s talk food!</h3>
          <div className="form-group">
            <label htmlFor="ci-guests" className="form-label">About how many guests?</label>
            <select id="ci-guests" className="form-input" required value={data.guestCount} onChange={(e) => update("guestCount", e.target.value)}>
              <option value="">Select a range</option>
              <option value="Under 25">Under 25</option>
              <option value="25–50">25 – 50</option>
              <option value="50–100">50 – 100</option>
              <option value="100–150">100 – 150</option>
              <option value="150–250">150 – 250</option>
              <option value="250+">250+</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">What sounds good?</label>
            <div className={styles.cakeStyleGrid}>
              {CATERING_MEAL_STYLES.map((m) => (
                <button type="button" key={m} className={`${styles.cakeStyleBtn} ${data.mealStyle === m ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("mealStyle", m)}>{m}</button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Budget feel</label>
            <div className={styles.cakeStyleGrid}>
              {CATERING_BUDGETS.map((b) => (
                <button type="button" key={b} className={`${styles.cakeStyleBtn} ${data.budget === b ? styles.cakeStyleBtnActive : ""}`} onClick={() => update("budget", b)}>{b}</button>
              ))}
            </div>
          </div>
          <div className={styles.yesNoRow}>
            <div className={styles.yesNoGroup}>
              <span className={styles.yesNoLabel}>Pickup or delivery?</span>
              <div className={styles.yesNoButtons}>
                <button type="button" className={`${styles.yesNoBtn} ${data.serviceType === "Pickup" ? styles.yesNoBtnActive : ""}`} onClick={() => update("serviceType", "Pickup")}>Pickup</button>
                <button type="button" className={`${styles.yesNoBtn} ${data.serviceType === "Delivery" ? styles.yesNoBtnActive : ""}`} onClick={() => update("serviceType", "Delivery")}>Delivery</button>
              </div>
            </div>
          </div>
          {data.serviceType === "Delivery" && (
            <p role="note" style={{ color: "#b3261e", fontSize: "0.9rem", fontWeight: 600, marginBottom: "var(--space-md)" }}>
              Delivery has its own separate fee, which will be added to the price of the order at the time the order is placed. The price is unique to every customer, depending on delivery location and order.
            </p>
          )}
          {data.serviceType === "Delivery" ? (
            <div style={{ marginTop: "var(--space-md)" }}>
              <div className="form-group">
                <label htmlFor="ci-dvenue" className="form-label">Delivery Location / Venue (Florida only)</label>
                <input type="text" id="ci-dvenue" className="form-input" required value={data.deliveryVenue} onChange={(e) => update("deliveryVenue", e.target.value)} placeholder="Venue name and street address" />
              </div>
              <div className={styles.formRow}>
                <div className="form-group">
                  <label htmlFor="ci-city" className="form-label">City</label>
                  <input type="text" id="ci-city" className="form-input" required value={data.deliveryCity} onChange={(e) => update("deliveryCity", e.target.value)} placeholder="e.g. Tampa" />
                </div>
                <div className="form-group">
                  <label htmlFor="ci-state" className="form-label">State</label>
                  <input type="text" id="ci-state" className="form-input" value="Florida" readOnly disabled />
                </div>
                <div className="form-group">
                  <label htmlFor="ci-zip" className="form-label">ZIP Code</label>
                  <input type="text" id="ci-zip" className="form-input" required inputMode="numeric" maxLength={5} value={data.deliveryZip} onChange={(e) => update("deliveryZip", e.target.value.replace(/\D/g, ""))} placeholder="33511" />
                </div>
              </div>
              {data.deliveryZip.length === 5 && !zipOk && (
                <p role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: "-8px" }}>
                  Delivery is only available to locations in Florida. Please enter a Florida ZIP code.
                </p>
              )}
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="ci-venue" className="form-label">Venue / delivery location (optional)</label>
              <input type="text" id="ci-venue" className="form-input" value={data.venue} onChange={(e) => update("venue", e.target.value)} placeholder="Address or venue name and city" />
            </div>
          )}
          <div className="form-group">
            <label htmlFor="ci-dietary" className="form-label">Any allergies or dietary needs? (optional)</label>
            <input type="text" id="ci-dietary" className="form-input" value={data.dietary} onChange={(e) => update("dietary", e.target.value)} placeholder="e.g. vegetarian options, nut allergy..." />
          </div>
          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="button" className="btn btn-primary" onClick={nextStep} disabled={!data.guestCount || deliveryIncomplete}>
              Next: Your Vision →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Your Vision */}
      {step === 3 && (
        <div className={styles.stepContent}>
          <h3 className={styles.stepTitle}>Anything else we should know?</h3>
          <div className="form-group">
            <label htmlFor="ci-vision" className="form-label">Tell us what you&apos;re picturing — what you like, what to avoid, and what you&apos;re looking for</label>
            <textarea id="ci-vision" className="form-input form-textarea" rows={4} value={data.vision} onChange={(e) => update("vision", e.target.value)} placeholder="Favorite dishes, must-haves, things to skip, presentation ideas, theme..." />
          </div>
          <InspirationPhoto data={data} update={update} label="Share an inspiration photo (optional)" />
          <div className={styles.stepNav}>
            <button type="button" className="btn btn-secondary" onClick={prevStep}>← Back</button>
            <button type="submit" className="btn btn-primary btn-lg" disabled={sending}>
              {sending ? "Sending..." : "Send Catering Request 🍽️"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

function ContactPageInner() {
  const searchParams = useSearchParams();
  const formParam = searchParams.get("form");

  const [inquiryType, setInquiryType] = useState("General");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const cardRef = useRef(null);

  // After Next, Back or Submit the new content can start above the screen,
  // so customers missed the next step or the confirmation. Scroll the top of
  // the form card back into view (below the sticky header) when it is not
  // already showing.
  const revealCard = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    const header = document.querySelector("header");
    const offset = (header ? header.getBoundingClientRect().bottom : 0) + 12;
    const top = card.getBoundingClientRect().top;
    if (top < offset || top > window.innerHeight * 0.6) {
      window.scrollTo({ top: window.scrollY + top - offset, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    if (submitted) revealCard();
  }, [submitted, revealCard]);

  useEffect(() => {
    if (formParam === "wedding-cake") setInquiryType("Wedding Cake");
    else if (formParam === "cake-order") setInquiryType("Cake Order");
    else if (formParam === "catering") setInquiryType("Catering");
  }, [formParam]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSending(true);
    const form = e.target;
    const formData = {
      site_slug: "moreno-bakery",
      form_type: inquiryType.toLowerCase().replace(/\s+/g, "-"),
      name: form.name.value,
      email: form.email.value,
      phone: form.phone.value,
      inquiry_type: inquiryType,
      message: form.message.value,
      _honey: form._honey.value,
    };
    try {
      await fetch("https://myaieditor.com/api/form-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
    } catch {
      /* silent */
    }
    setSending(false);
    setSubmitted(true);
  }

  async function handleWeddingSubmit(formData) {
    setSending(true);
    try {
      await fetch("https://myaieditor.com/api/form-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
    } catch {
      /* silent */
    }
    setSending(false);
    setSubmitted(true);
  }

  return (
    <>
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className={styles.hero}>
        <Image src="/images/heroes/hero-contact.jpg" alt="Moreno Bakery storefront in Brandon, FL" width={1400} height={800} className={styles.heroImage} priority />
        <div className={styles.heroOverlay} />
        <div className={styles.heroContent}>
          <div className={styles.heroGrid}>
            {/* ── Form Card (left column) ─── */}
            <div className={styles.formCard} ref={cardRef}>
              <h2>
                {inquiryType === "Wedding Cake" && "Wedding Cake Questionnaire"}
                {inquiryType === "Cake Order" && "Custom Cake Order"}
                {inquiryType === "Catering" && "Catering Inquiry"}
                {inquiryType !== "Wedding Cake" && inquiryType !== "Cake Order" && inquiryType !== "Catering" && "Send an Inquiry"}
              </h2>

              {!submitted ? (
                <>
                  <div className={styles.inquiryTabs}>
                    {INQUIRY_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        className={`${styles.inquiryTab} ${inquiryType === type ? styles.inquiryTabActive : ""}`}
                        onClick={() => setInquiryType(type)}
                      >
                        {type === "Wedding Cake" ? "💍 Wedding" : type === "Cake Order" ? "🎂 Cake Order" : type}
                      </button>
                    ))}
                  </div>

                  {inquiryType === "Wedding Cake" ? (
                    <WeddingCakeForm onSubmit={handleWeddingSubmit} sending={sending} onStepChange={revealCard} />
                  ) : inquiryType === "Cake Order" ? (
                    <CakeOrderForm onSubmit={handleWeddingSubmit} sending={sending} onStepChange={revealCard} />
                  ) : inquiryType === "Catering" ? (
                    <CateringInquiryForm onSubmit={handleWeddingSubmit} sending={sending} onStepChange={revealCard} />
                  ) : (
                    <form onSubmit={handleSubmit}>
                      <input type="text" name="_honey" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />
                      <div className={styles.formRow}>
                        <div className="form-group">
                          <label htmlFor="name" className="form-label">Name</label>
                          <input type="text" id="name" name="name" className="form-input" required />
                        </div>
                        <div className="form-group">
                          <label htmlFor="phone" className="form-label">Phone</label>
                          <input type="tel" id="phone" name="phone" className="form-input" required />
                        </div>
                      </div>
                      <div className="form-group">
                        <label htmlFor="email" className="form-label">Email</label>
                        <input type="email" id="email" name="email" className="form-input" required />
                      </div>
                      <div className="form-group">
                        <label htmlFor="message" className="form-label">
                          {inquiryType === "General" && "How can we help?"}
                          {inquiryType === "Catering" && "Tell us about your event (date, guest count, menu ideas)"}
                        </label>
                        <textarea id="message" name="message" className="form-input form-textarea" rows={5} required />
                      </div>
                      <button type="submit" className="btn btn-primary btn-lg" style={{ width: "100%" }} disabled={sending}>
                        {sending ? "Sending..." : `Send ${inquiryType} Inquiry`}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className={styles.successMessage}>
                  <div className={styles.successIcon}>
                    {inquiryType === "Wedding Cake" ? "💍🎂" : inquiryType === "Cake Order" ? "🎂✨" : inquiryType === "Catering" ? "🍽️✨" : "✓"}
                  </div>
                  <h3>
                    {inquiryType === "Wedding Cake" ? "We Can't Wait to Create Your Dream Cake!" : inquiryType === "Cake Order" ? "Your Cake Order Has Been Submitted!" : inquiryType === "Catering" ? "Your Catering Request Is In!" : "Thank You!"}
                  </h3>
                  <p>
                    {inquiryType === "Wedding Cake"
                      ? "Your wedding cake questionnaire has been sent to our cake team. We'll be in touch within 24-48 hours to schedule your tasting consultation."
                      : inquiryType === "Cake Order"
                      ? "Your custom cake order has been sent to our bakers. We'll reach out within 24-48 hours to go over the details and your deposit."
                      : inquiryType === "Catering"
                      ? "Your catering request has been sent to our events team. We'll reach out within 24-48 hours to plan the details."
                      : `Your ${inquiryType.toLowerCase()} inquiry has been sent. Moreno Bakery will get back to you soon.`}
                    {" "}For faster service, call{" "}
                    <a href="tel:8136890320">813.689.0320</a>.
                  </p>
                  {(inquiryType === "Cake Order" || inquiryType === "Wedding Cake" || inquiryType === "Catering") && (
                    <p>
                      Please note that this is not a finalized or confirmed order. Your order is only confirmed once a member of our team contacts you to confirm it. Every order will require a deposit to confirm it.
                      {" "}You will receive an email or phone call from the store to confirm your order within 24-48 hours.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* ── Hero text (right column) ─── */}
            <div className={styles.heroText}>
              <h1>Contact Moreno Bakery in Brandon, FL</h1>
              <p className={styles.heroSub}>
                Whether you want to stop in for bakery favorites, ask about a cake,
                start a catering order, or plan a wedding consultation — we make the
                next step simple.
              </p>
              <div className={styles.heroCtas}>
                <a href="tel:8136890320" className="btn btn-white btn-lg">
                  Call 813.689.0320
                </a>
                <a
                  href="https://maps.google.com/?q=Moreno+Bakery+737+W+Brandon+Blvd+Brandon+FL"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-lg"
                  style={{ borderColor: "#fff", color: "#fff" }}
                >
                  Get Directions
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Contact Grid ──────────────────────────────────── */}
      <section>
        <div className="container">
          <div className={styles.contactGrid}>
            {/* ── Info Card ─── */}
            <div className={styles.infoCard}>
              <h2>Visit Moreno Bakery</h2>

              <div className={styles.infoItem}>
                <div className={styles.infoIcon}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                </div>
                <div>
                  <h3>Address</h3>
                  <p>737 W. Brandon Blvd.<br />Brandon, FL 33511</p>
                </div>
              </div>

              <div className={styles.infoItem}>
                <div className={styles.infoIcon}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"/></svg>
                </div>
                <div>
                  <h3>Phone</h3>
                  <a href="tel:8136890320">813.689.0320</a>
                </div>
              </div>

              <div className={styles.infoItem}>
                <div className={styles.infoIcon}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                </div>
                <div>
                  <h3>Email</h3>
                  <a href="mailto:susan@morenobakery.com">susan@morenobakery.com</a>
                </div>
              </div>

              <h3 style={{ marginTop: "var(--space-xl)", marginBottom: "var(--space-sm)" }}>Hours</h3>
              <table className={styles.hoursTable}>
                <tbody>
                  <tr><td>Monday – Saturday</td><td>7:00am – 7:00pm</td></tr>
                  <tr><td>Sunday</td><td>9:00am – 4:00pm</td></tr>
                </tbody>
              </table>

              <h3 style={{ marginTop: "var(--space-xl)", marginBottom: "var(--space-sm)" }}>Follow Us</h3>
              <div className={styles.socialLinks}>
                <a href="https://facebook.com/morenosbakery" target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="Facebook">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/></svg>
                </a>
                <a href="https://instagram.com/morenobakery" target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="Instagram">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                </a>
                <a href="https://tiktok.com/@moreno_bakery" target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="TikTok">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.11V9a6.33 6.33 0 00-.79-.05A6.34 6.34 0 003.15 15.3a6.34 6.34 0 0010.86 4.46V13a8.18 8.18 0 005.58 2.18V11.7a4.83 4.83 0 01-3.77-1.24V6.69h3.77z"/></svg>
                </a>
              </div>

              <div className={styles.holidayNote} style={{ textAlign: "left", paddingTop: "var(--space-lg)" }}>
                <p><strong>Holiday closures:</strong> New Year&apos;s Day, Easter Sunday, Thanksgiving Day, Christmas Day</p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Map ───────────────────────────────────────────── */}
      <section className={styles.mapSection}>
        <div className="container">
          <h2 className="text-center" style={{ marginBottom: "var(--space-xl)" }}>Find Moreno Bakery</h2>
          <div className={styles.mapWrap}>
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3526.6!2d-82.2892!3d27.9376!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x88c2c9f5b4c7a3b1%3A0x1234567890abcdef!2sMoreno%20Bakery!5e0!3m2!1sen!2sus!4v1234567890"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Moreno Bakery location map"
            />
          </div>
        </div>
      </section>

      {/* ── Quick Links ───────────────────────────────────── */}
      <section style={{ padding: "var(--space-3xl) 0", textAlign: "center" }}>
        <div className="container">
          <h2>Everyday Orders, Pickup, and Menu Questions</h2>
          <p className="text-muted" style={{ maxWidth: 560, margin: "0 auto var(--space-xl)" }}>
            Not every visit is a big event. Many people simply want to know what
            is on the menu or how to place an everyday order.
          </p>
          <div style={{ display: "flex", gap: "var(--space-md)", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/menu" className="btn btn-primary btn-lg">View Menu</Link>
            <a href="tel:8136890320" className="btn btn-secondary btn-lg">Call Now</a>
            <a
              href="https://maps.google.com/?q=Moreno+Bakery+737+W+Brandon+Blvd+Brandon+FL"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-lg"
            >
              Get Directions
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

export default function ContactPage() {
  return (
    <Suspense>
      <ContactPageInner />
    </Suspense>
  );
}
