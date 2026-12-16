"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./apply.module.css";
import { sendForm, warmForm, SEND_FAILED_MESSAGE } from "../../lib/sendForm";

const STORAGE_KEY = "moreno-job-application";
const MAX_JOBS = 5;

const POSITIONS = [
  { value: "Front Counter", label: "Front Counter & Customer Service" },
  { value: "Bakery & Kitchen", label: "Bakery & Kitchen Production" },
  { value: "Support", label: "Cleaning, Stocking & Support" },
  { value: "Open to any role", label: "Open to any role" },
];

const SCHOOLS = [
  { id: "highSchool", label: "High school", study: false },
  { id: "college", label: "College", study: true },
  { id: "gradSchool", label: "Graduate school", study: true },
  { id: "trade", label: "Trade or business school", study: true },
];

const EMPTY_JOB = { employer: "", dates: "", address: "", pay: "", work: "" };

const EMPTY = {
  position: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  street: "",
  city: "",
  state: "FL",
  zip: "",
  over18: "",
  lawful: "",
  appliedBefore: "",
  employedBefore: "",
  employedNow: "",
  contactEmployer: "",
  employerContact: "",
  startDate: "",
  schedule: [],
  travel: "",
  felony: "",
  felonyExplain: "",
  schools: {},
  jobs: [EMPTY_JOB],
  training: "",
  associations: "",
  other: "",
  certify: false,
};

const STEPS = [
  { id: "position", title: "What position are you applying for?" },
  { id: "contact", title: "How can we reach you?" },
  { id: "address", title: "What is your current address?" },
  { id: "basics", title: "A few quick questions" },
  { id: "current", title: "Are you working now?" },
  { id: "availability", title: "When can you work?" },
  { id: "background", title: "Background" },
  { id: "education", title: "Tell us about your education" },
  { id: "experience", title: "Where have you worked?" },
  { id: "more", title: "Anything else we should know?" },
  { id: "review", title: "Review and submit" },
];

const filled = (v) => String(v || "").trim() !== "";
const jobHasContent = (job) => Object.values(job).some(filled);

function formatDate(iso) {
  const [y, m, d] = String(iso).split("-");
  return y && m && d ? `${m}/${d}/${y}` : "";
}

function validate(id, d) {
  const e = {};
  const need = (key, msg) => {
    if (!filled(d[key])) e[key] = msg;
  };
  const pick = "Please choose an answer.";

  if (id === "position") need("position", "Please choose a position.");
  if (id === "contact") {
    need("firstName", "Please enter your first name.");
    need("lastName", "Please enter your last name.");
    if (d.phone.replace(/\D/g, "").length < 10) e.phone = "Please enter a 10 digit phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) e.email = "Please enter a valid email address.";
  }
  if (id === "address") {
    need("street", "Please enter your street address.");
    need("city", "Please enter your city.");
    need("state", "Please enter your state.");
    if (!/^\d{5}(-\d{4})?$/.test(d.zip.trim())) e.zip = "Please enter a 5 digit ZIP code.";
  }
  if (id === "basics") {
    ["over18", "lawful", "appliedBefore", "employedBefore"].forEach((k) => need(k, pick));
  }
  if (id === "current") {
    need("employedNow", pick);
    if (d.employedNow === "Yes") {
      need("contactEmployer", pick);
      if (d.contactEmployer === "Yes") need("employerContact", "Please enter your employer's address and phone number.");
    }
  }
  if (id === "availability") {
    need("startDate", "Please choose a date.");
    if (!d.schedule.length) e.schedule = "Please choose at least one.";
    need("travel", pick);
  }
  if (id === "background") {
    need("felony", pick);
    if (d.felony === "Yes") need("felonyExplain", "Please add a short explanation.");
  }
  if (id === "education") {
    SCHOOLS.forEach((s) => {
      const entry = d.schools[s.id];
      if (entry && !filled(entry.name)) e[`school-${s.id}`] = "Please enter the school name.";
    });
  }
  if (id === "experience") {
    d.jobs.forEach((job, i) => {
      if (jobHasContent(job) && !filled(job.employer)) e[`job-${i}`] = "Please enter the employer's name.";
    });
  }
  if (id === "review" && !d.certify) e.certify = "Please check the box to certify your application.";
  return e;
}

// The answers grouped the way the bakery reads them. The same groups feed the
// review card, the notification email, and the admin portal.
function summarize(d) {
  const schools = SCHOOLS.filter((s) => d.schools[s.id]).map((s) => {
    const x = d.schools[s.id];
    return [
      `${s.label}: ${x.name.trim()}`,
      x.graduated && `Graduated: ${x.graduated}`,
      s.study && filled(x.study) && `Area of study: ${x.study.trim()}`,
    ]
      .filter(Boolean)
      .join("\n");
  });

  const jobs = d.jobs.filter(jobHasContent).map((j, i) =>
    [
      `${i + 1}. ${j.employer.trim()}`,
      filled(j.dates) && `Dates: ${j.dates.trim()}`,
      filled(j.address) && `Address: ${j.address.trim()}`,
      filled(j.pay) && `Pay: ${j.pay.trim()}`,
      filled(j.work) && `Work performed: ${j.work.trim()}`,
    ]
      .filter(Boolean)
      .join("\n")
  );

  return {
    position: d.position,
    contact: [`${d.firstName.trim()} ${d.lastName.trim()}`, d.phone.trim(), d.email.trim()].join("\n"),
    address: `${d.street.trim()}\n${d.city.trim()}, ${d.state.trim()} ${d.zip.trim()}`,
    basics: [
      `At least age 18: ${d.over18}`,
      `Can be lawfully employed: ${d.lawful}`,
      `Filed an application with us before: ${d.appliedBefore}`,
      `Employed by us before: ${d.employedBefore}`,
    ].join("\n"),
    current: [
      `Currently employed: ${d.employedNow}`,
      d.employedNow === "Yes" && `May we contact current employer: ${d.contactEmployer}`,
      d.employedNow === "Yes" && d.contactEmployer === "Yes" && `Employer address and phone: ${d.employerContact.trim()}`,
    ]
      .filter(Boolean)
      .join("\n"),
    availability: [
      `Date available: ${formatDate(d.startDate)}`,
      `Available for: ${d.schedule.join(", ")}`,
      `Can travel if the job requires it: ${d.travel}`,
    ].join("\n"),
    background: [
      `Felony conviction within 7 years: ${d.felony}`,
      d.felony === "Yes" && `Explanation: ${d.felonyExplain.trim()}`,
    ]
      .filter(Boolean)
      .join("\n"),
    education: schools.join("\n\n") || "None listed",
    experience: jobs.join("\n\n") || "None listed",
    more:
      [
        filled(d.training) && `Relevant training: ${d.training.trim()}`,
        filled(d.associations) && `Professional associations: ${d.associations.trim()}`,
        filled(d.other) && `Other information: ${d.other.trim()}`,
      ]
        .filter(Boolean)
        .join("\n") || "None listed",
  };
}

function FieldError({ id, children }) {
  return children ? (
    <p className={styles.error} id={id} role="alert">
      {children}
    </p>
  ) : null;
}

function Field({ label, name, value, onChange, error, optional, as: As = "input", ...rest }) {
  return (
    <div className={styles.field}>
      <label htmlFor={name} className="form-label">
        {label}
        {optional && <span className={styles.optional}> (optional)</span>}
      </label>
      <As
        id={name}
        name={name}
        className={`form-input ${As === "textarea" ? "form-textarea" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        {...rest}
      />
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </div>
  );
}

// Real radio buttons and checkboxes, styled as large tap targets.
function Choices({ legend, hint, hideLegend, name, options, value, onChange, error, multi, stacked }) {
  return (
    <fieldset className={styles.choices} aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={hideLegend ? "sr-only" : "form-label"}>{legend}</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={stacked ? styles.optionsStacked : styles.options}>
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          const checked = multi ? value.includes(opt.value) : value === opt.value;
          return (
            <label key={opt.value} className={`${styles.option} ${checked ? styles.optionOn : ""}`}>
              <input
                type={multi ? "checkbox" : "radio"}
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() =>
                  onChange(
                    multi
                      ? checked
                        ? value.filter((v) => v !== opt.value)
                        : [...value, opt.value]
                      : opt.value
                  )
                }
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </fieldset>
  );
}

const YES_NO = ["Yes", "No"];

export default function ApplicationForm() {
  const [data, setData] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [openJob, setOpenJob] = useState(0);
  const [errors, setErrors] = useState({});
  const [returnToReview, setReturnToReview] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [restored, setRestored] = useState(false);
  const cardRef = useRef(null);
  const headingRef = useRef(null);
  const honeyRef = useRef(null);
  const moved = useRef(false);

  // Keep answers for this browser tab only, so a refresh or an accidental
  // "back" does not wipe out a half finished application.
  useEffect(() => {
    warmForm();
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.data) {
        setData({ ...EMPTY, ...saved.data, certify: false });
        setStep(Math.min(Math.max(Number(saved.step) || 0, 0), STEPS.length - 1));
      }
    } catch {
      /* nothing saved */
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored || submitted) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ data, step }));
    } catch {
      /* storage unavailable */
    }
  }, [data, step, restored, submitted]);

  // After moving between cards, bring the new card into view and focus it.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    cardRef.current?.scrollIntoView({ block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step, submitted]);

  const current = STEPS[step];
  const isReview = current.id === "review";

  function set(key, value) {
    setData((d) => ({ ...d, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  }

  function setSchool(id, patch) {
    setData((d) => ({ ...d, schools: { ...d.schools, [id]: { ...d.schools[id], ...patch } } }));
    setErrors((e) => ({ ...e, [`school-${id}`]: undefined }));
  }

  function setJob(i, patch) {
    setData((d) => ({ ...d, jobs: d.jobs.map((j, n) => (n === i ? { ...j, ...patch } : j)) }));
    setErrors((e) => ({ ...e, [`job-${i}`]: undefined }));
  }

  function goTo(next) {
    moved.current = true;
    setErrors({});
    setSendFailed(false);
    setStep(next);
  }

  function showErrors(found) {
    setErrors(found);
    const badJob = Object.keys(found).find((k) => k.startsWith("job-"));
    if (badJob) setOpenJob(Number(badJob.slice(4)));
    requestAnimationFrame(() => {
      const msg = cardRef.current?.querySelector('[role="alert"]');
      const field = msg?.parentElement?.querySelector("input, textarea");
      field?.focus();
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (sending) return;
    const found = validate(current.id, data);
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }
    if (!isReview) {
      const next = returnToReview ? STEPS.length - 1 : step + 1;
      setReturnToReview(false);
      goTo(next);
      return;
    }

    // A restored application could have a gap on an earlier card.
    const gap = STEPS.findIndex((s) => Object.keys(validate(s.id, data)).length);
    if (gap !== -1) {
      setReturnToReview(true);
      goTo(gap);
      return;
    }

    setSending(true);
    setSendFailed(false);
    const s = summarize(data);
    const ok = await sendForm({
      site_slug: "moreno-bakery",
      form_type: "job-application",
      interest: s.position,
      first_name: data.firstName.trim(),
      last_name: data.lastName.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      address: s.address,
      availability: s.availability,
      job_information: `${s.basics}\n${s.current}\n${s.background}`,
      education: s.education,
      employment_experience: s.experience,
      training_and_other_info: s.more,
      certification: "Applicant certified the answers are true and complete and authorized investigation of all statements.",
      _honey: honeyRef.current?.value || "",
    });
    setSending(false);
    if (!ok) {
      setSendFailed(true);
      return;
    }
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    moved.current = true;
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className={`${styles.card} ${styles.done}`} ref={cardRef}>
        <h2 ref={headingRef} tabIndex={-1}>Thank You, {data.firstName.trim()}!</h2>
        <p>
          Your application has been submitted and will remain active for 180
          days. Questions? Call <a href="tel:8136890320">813.689.0320</a>.
        </p>
        <Link href="/" className="btn btn-primary">Back to Moreno Bakery</Link>
      </div>
    );
  }

  const summary = isReview ? summarize(data) : null;

  return (
    <div className={styles.card} ref={cardRef}>
      <div className={styles.progressRow}>
        <span>Step {step + 1} of {STEPS.length}</span>
      </div>
      <div
        className={styles.progressBar}
        role="progressbar"
        aria-label="Application progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
      >
        <div className={styles.progressFill} style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <input ref={honeyRef} type="text" name="_honey" style={{ display: "none" }} tabIndex={-1} autoComplete="off" aria-hidden="true" />

        <div className={styles.body} key={current.id}>
          <h2 ref={headingRef} tabIndex={-1}>{current.title}</h2>

          {current.id === "position" && (
            <Choices legend={current.title} hideLegend stacked name="position" options={POSITIONS} value={data.position} onChange={(v) => set("position", v)} error={errors.position} />
          )}

          {current.id === "contact" && (
            <>
              <div className={styles.row}>
                <Field label="First name" name="firstName" autoComplete="given-name" value={data.firstName} onChange={(v) => set("firstName", v)} error={errors.firstName} />
                <Field label="Last name" name="lastName" autoComplete="family-name" value={data.lastName} onChange={(v) => set("lastName", v)} error={errors.lastName} />
              </div>
              <Field label="Phone number" name="phone" type="tel" autoComplete="tel" value={data.phone} onChange={(v) => set("phone", v)} error={errors.phone} />
              <Field label="Email address" name="email" type="email" autoComplete="email" value={data.email} onChange={(v) => set("email", v)} error={errors.email} />
            </>
          )}

          {current.id === "address" && (
            <>
              <Field label="Street address" name="street" autoComplete="street-address" value={data.street} onChange={(v) => set("street", v)} error={errors.street} />
              <Field label="City" name="city" autoComplete="address-level2" value={data.city} onChange={(v) => set("city", v)} error={errors.city} />
              <div className={styles.row}>
                <Field label="State" name="state" autoComplete="address-level1" value={data.state} onChange={(v) => set("state", v)} error={errors.state} />
                <Field label="ZIP code" name="zip" inputMode="numeric" autoComplete="postal-code" value={data.zip} onChange={(v) => set("zip", v)} error={errors.zip} />
              </div>
            </>
          )}

          {current.id === "basics" && (
            <>
              <Choices legend="Are you at least age 18?" name="over18" options={YES_NO} value={data.over18} onChange={(v) => set("over18", v)} error={errors.over18} />
              <Choices legend="Can you be lawfully employed by us?" hint="Proof of citizenship or immigration status is required on employment." name="lawful" options={YES_NO} value={data.lawful} onChange={(v) => set("lawful", v)} error={errors.lawful} />
              <Choices legend="Have you filed an application with us before?" name="appliedBefore" options={YES_NO} value={data.appliedBefore} onChange={(v) => set("appliedBefore", v)} error={errors.appliedBefore} />
              <Choices legend="Have you been employed by us before?" name="employedBefore" options={YES_NO} value={data.employedBefore} onChange={(v) => set("employedBefore", v)} error={errors.employedBefore} />
            </>
          )}

          {current.id === "current" && (
            <>
              <Choices legend="Are you currently employed?" name="employedNow" options={YES_NO} value={data.employedNow} onChange={(v) => set("employedNow", v)} error={errors.employedNow} />
              {data.employedNow === "Yes" && (
                <Choices legend="May we contact your current employer?" name="contactEmployer" options={YES_NO} value={data.contactEmployer} onChange={(v) => set("contactEmployer", v)} error={errors.contactEmployer} />
              )}
              {data.employedNow === "Yes" && data.contactEmployer === "Yes" && (
                <Field as="textarea" rows={3} label="Current employer's address and phone number" name="employerContact" value={data.employerContact} onChange={(v) => set("employerContact", v)} error={errors.employerContact} />
              )}
            </>
          )}

          {current.id === "availability" && (
            <>
              <Field label="What date are you available to start?" name="startDate" type="date" value={data.startDate} onChange={(v) => set("startDate", v)} error={errors.startDate} />
              <Choices legend="Are you available for:" hint="Choose all that apply." multi name="schedule" options={["Full time", "Part time", "Temporary"]} value={data.schedule} onChange={(v) => set("schedule", v)} error={errors.schedule} />
              <Choices legend="Can you travel if the job requires it?" name="travel" options={YES_NO} value={data.travel} onChange={(v) => set("travel", v)} error={errors.travel} />
            </>
          )}

          {current.id === "background" && (
            <>
              <Choices legend="Have you been convicted of a felony within 7 years?" name="felony" options={YES_NO} value={data.felony} onChange={(v) => set("felony", v)} error={errors.felony} />
              {data.felony === "Yes" && (
                <Field as="textarea" rows={4} label="Please explain" name="felonyExplain" value={data.felonyExplain} onChange={(v) => set("felonyExplain", v)} error={errors.felonyExplain} />
              )}
            </>
          )}

          {current.id === "education" && (
            <>
              <p className={styles.lead}>Choose each one you attended and we will ask for the details. If none apply, select Next.</p>
              <Choices
                legend="Schools attended"
                hideLegend
                multi
                name="schools"
                options={SCHOOLS.map((s) => ({ value: s.id, label: s.label }))}
                value={SCHOOLS.filter((s) => data.schools[s.id]).map((s) => s.id)}
                onChange={(ids) =>
                  set(
                    "schools",
                    Object.fromEntries(ids.map((id) => [id, data.schools[id] || { name: "", graduated: "", study: "" }]))
                  )
                }
              />
              {SCHOOLS.filter((s) => data.schools[s.id]).map((s) => {
                const x = data.schools[s.id];
                return (
                  <div key={s.id} className={styles.group}>
                    <h3>{s.label}</h3>
                    <Field label="School name" name={`school-${s.id}`} value={x.name} onChange={(v) => setSchool(s.id, { name: v })} error={errors[`school-${s.id}`]} />
                    <Choices legend="Did you graduate?" name={`graduated-${s.id}`} options={YES_NO} value={x.graduated} onChange={(v) => setSchool(s.id, { graduated: v })} />
                    {s.study && (
                      <Field label="Area of study" optional name={`study-${s.id}`} value={x.study} onChange={(v) => setSchool(s.id, { study: v })} />
                    )}
                  </div>
                );
              })}
            </>
          )}

          {current.id === "experience" && (
            <>
              <p className={styles.lead}>Start with your current or most recent job. If this would be your first job, select Next.</p>
              {data.jobs.map((job, i) =>
                i === openJob ? (
                  <div key={i} className={styles.group}>
                    <h3>Job {i + 1}</h3>
                    <Field label="Employer" name={`job-${i}`} value={job.employer} onChange={(v) => setJob(i, { employer: v })} error={errors[`job-${i}`]} />
                    <div className={styles.row}>
                      <Field label="Dates" optional name={`dates-${i}`} placeholder="June 2022 to May 2025" value={job.dates} onChange={(v) => setJob(i, { dates: v })} />
                      <Field label="Pay" optional name={`pay-${i}`} value={job.pay} onChange={(v) => setJob(i, { pay: v })} />
                    </div>
                    <Field label="Address" optional name={`jobAddress-${i}`} value={job.address} onChange={(v) => setJob(i, { address: v })} />
                    <Field as="textarea" rows={3} label="Describe the work you performed" optional name={`work-${i}`} value={job.work} onChange={(v) => setJob(i, { work: v })} />
                  </div>
                ) : (
                  <div key={i} className={styles.savedJob}>
                    <span>{job.employer.trim() || `Job ${i + 1}`}</span>
                    <button type="button" className={styles.textBtn} aria-label={`Edit ${job.employer.trim() || `job ${i + 1}`}`} onClick={() => setOpenJob(i)}>Edit</button>
                    <button
                      type="button"
                      className={styles.textBtn}
                      aria-label={`Remove ${job.employer.trim() || `job ${i + 1}`}`}
                      onClick={() => {
                        set("jobs", data.jobs.filter((_, n) => n !== i));
                        setErrors({});
                        setOpenJob(openJob > i ? openJob - 1 : openJob);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )
              )}
              {data.jobs.length < MAX_JOBS && data.jobs.every(jobHasContent) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const found = validate("experience", data);
                    if (Object.keys(found).length) {
                      showErrors(found);
                      return;
                    }
                    setOpenJob(data.jobs.length);
                    set("jobs", [...data.jobs, EMPTY_JOB]);
                  }}
                >
                  Add another job
                </button>
              )}
            </>
          )}

          {current.id === "more" && (
            <>
              <Field as="textarea" rows={3} label="Describe any relevant employment training" optional name="training" value={data.training} onChange={(v) => set("training", v)} />
              <Field as="textarea" rows={3} label="Professional or business-related associations" optional name="associations" value={data.associations} onChange={(v) => set("associations", v)} />
              <Field as="textarea" rows={3} label="Other information relevant to the job" optional name="other" value={data.other} onChange={(v) => set("other", v)} />
            </>
          )}

          {isReview && (
            <>
              <dl className={styles.review}>
                {STEPS.slice(0, -1).map((s, i) => (
                  <div key={s.id}>
                    <dt>
                      {REVIEW_LABELS[s.id]}
                      <button
                        type="button"
                        className={styles.textBtn}
                        aria-label={`Edit ${REVIEW_LABELS[s.id].toLowerCase()}`}
                        onClick={() => {
                          setReturnToReview(true);
                          goTo(i);
                        }}
                      >
                        Edit
                      </button>
                    </dt>
                    <dd>{summary[s.id]}</dd>
                  </div>
                ))}
              </dl>
              <div className={styles.legal}>
                <p><strong>This application will remain active for 180 days.</strong></p>
                <p>
                  I certify that the answers given herein are true and complete
                  to the best of my knowledge. I understand that any
                  falsification, misrepresentation, or omission of facts on this
                  application (or required documents) will be cause for denial
                  of employment or immediate discharge from employment.
                </p>
                <p>
                  I authorize investigation of all statements contained in this
                  application and release from all liability any persons or
                  employers supplying such information and I also release this
                  company from all liability that might result from making the
                  investigation.
                </p>
              </div>
              <div>
                <label className={styles.certify}>
                  <input type="checkbox" checked={data.certify} onChange={(e) => set("certify", e.target.checked)} aria-describedby={errors.certify ? "certify-error" : undefined} />
                  <span>I have read and agree to the statements above.</span>
                </label>
                <FieldError id="certify-error">{errors.certify}</FieldError>
              </div>
              {sendFailed && <p className={styles.error} role="alert">{SEND_FAILED_MESSAGE}</p>}
            </>
          )}
        </div>

        <div className={styles.nav}>
          {step > 0 && !returnToReview && (
            <button type="button" className="btn btn-secondary" onClick={() => goTo(step - 1)} disabled={sending}>
              Back
            </button>
          )}
          <button type="submit" className={`btn btn-primary ${styles.next}`} disabled={sending || !restored}>
            {isReview ? (sending ? "Sending..." : "Submit Application") : returnToReview ? "Save and Return to Review" : "Next"}
          </button>
        </div>
      </form>
    </div>
  );
}

const REVIEW_LABELS = {
  position: "Position",
  contact: "Contact",
  address: "Address",
  basics: "Quick questions",
  current: "Current job",
  availability: "Availability",
  background: "Background",
  education: "Education",
  experience: "Employment experience",
  more: "Training and other information",
};
