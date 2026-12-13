import { transpileToJs } from "../src/lib/transpileToJs";
import { suggestEntry, traceOffline } from "../src/lib/offlineTrace";

const java = `private boolean solve(String s, String p, int i, int j){
    if(i<0 && j<0) return true;
    if(j<0) return false;
    if(i<0){
        if(p.charAt(j)=='*') return solve(s, p, i, j-2);
        return false;
    }
    if(p.charAt(j)=='*'){
        boolean skip = solve(s, p, i, j-2);
        boolean use = (p.charAt(j-1)=='.' || p.charAt(j-1)==s.charAt(i)) && solve(s, p, i-1, j);
        return skip || use;
    }
    if(p.charAt(j)=='.' || p.charAt(j)==s.charAt(i)) return solve(s, p, i-1, j-1);
    return false;
}`;

console.log("suggest", suggestEntry(java));
console.log("---js---\n", transpileToJs(java, "java").js);

const r = traceOffline({
  code: java,
  language: "java",
  entry: 'solve("aa", "a*", 1, 1)',
});
console.log("java steps", r.steps.length, "calls", r.callCount, "ret", r.returnValue, "diag", r.diagnosis);

const py = `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)`;
console.log(
  "py",
  traceOffline({ code: py, language: "python", entry: "fib(4)" }).returnValue,
);

const go = `func fib(n int) int {
  if n <= 1 { return n }
  return fib(n-1) + fib(n-2)
}`;
console.log("go", traceOffline({ code: go, language: "go", entry: "fib(4)" }).returnValue);
