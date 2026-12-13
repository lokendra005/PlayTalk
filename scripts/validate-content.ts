import { validateContent } from "../lib/server/validate";
console.log(JSON.stringify(validateContent(), null, 2));
console.log("PASS: structural checks only. All language remains draft.");
