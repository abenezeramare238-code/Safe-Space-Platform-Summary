"use client";

import { LANGUAGE_FIELD, ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import { LANGUAGE_NAMES, type Faq } from "@/lib/types";

export default function Faqs() {
  return (
    <ResourcePage<Faq>
      path="/admin/faqs" title="Questions" noun="Question" empty="No questions yet."
      description="Shown in the app's advisor with your exact answer, without the AI. The AI also reads them."
      fields={[
        LANGUAGE_FIELD,
        { name: "question", label: "Question", kind: "text", maxLength: 500 },
        { name: "answer", label: "Answer", kind: "long", maxLength: 4000 },
        { name: "is_active", label: "Shown in the app", kind: "switch" },
      ]}
      blank={{ language: "am", question: "", answer: "", is_active: true }}
      nameOf={(f) => f.question}
      columns={[
        { label: "Question", className: "whitespace-normal min-w-72", cell: (f) => <><p className="font-medium">{f.question}</p><p className="mt-1 line-clamp-2 text-muted-foreground">{f.answer}</p></> },
        { label: "Language", cell: (f) => LANGUAGE_NAMES[f.language] },
        { label: "Use", cell: (f) => <Badge variant="secondary">{f.is_active ? "Shown" : "Hidden"}</Badge> },
      ]}
    />
  );
}
