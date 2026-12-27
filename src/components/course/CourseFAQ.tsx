import { ChevronDown } from "lucide-react";
import { FAQS } from "@/data/courseData";

export function CourseFAQ() {
  return (
    <section id="faq">
      <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Questions</h2>
      <div className="mt-6 border-t border-charcoal/15">
        {FAQS.map((faq) => (
          <details key={faq.question} name="course-questions" className="group border-b border-charcoal/15">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium text-charcoal [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-charcoal/60 transition-transform group-open:rotate-180" />
            </summary>
            <p className="max-w-2xl pb-5 text-base leading-7 text-charcoal/75">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
