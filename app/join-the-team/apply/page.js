import Link from "next/link";
import ApplicationForm from "./ApplicationForm";
import styles from "./apply.module.css";

const title = "Job Application | Moreno Bakery, Brandon, FL";
const description =
  "Apply to work at Moreno Bakery in Brandon, FL. Answer a few short questions, one card at a time, from your phone or computer.";

export const metadata = {
  title,
  description,
  openGraph: { title, description },
};

export default function ApplyPage() {
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.intro}>
          <h1>Apply to Work at Moreno Bakery</h1>
          <p>
            A few short questions, one card at a time. Prefer to talk first? Call{" "}
            <a href="tel:8136890320">813.689.0320</a> or{" "}
            <Link href="/join-the-team">read about working here</Link>.
          </p>
        </div>

        <ApplicationForm />

        <p className={styles.eeo}>
          We consider applicants for all positions without regard to race,
          color, religion, creed, gender, national origin, age, marital or
          veteran status, disability, or any other legally protected status.
        </p>
      </div>
    </section>
  );
}
