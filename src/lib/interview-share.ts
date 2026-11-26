export function redactContactDetails(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "[link removed]")
    .replace(/(?:\+?\d[\d ()-]{6,}\d)/g, (value) => value.replace(/\D/g, "").length >= 7 ? "[phone removed]" : value);
}

export function interviewShareDraft(input: { company: string; role: string; rounds: string; questions: string[]; includeCompany: boolean; includeProcess: boolean }) {
  return {
    title: redactContactDetails(`Interview questions${input.role ? ` · ${input.role}` : ""}`).slice(0, 140),
    company: input.includeCompany ? redactContactDetails(input.company).slice(0, 100) : "",
    category: "interview" as const,
    content: redactContactDetails([
      input.role && `Role: ${input.role}`,
      input.includeProcess && input.rounds && `Process: ${input.rounds}`,
      `Questions asked:\n${input.questions.map((q) => `• ${q}`).join("\n")}`,
    ].filter(Boolean).join("\n\n")),
  };
}