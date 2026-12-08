# JavaScript Code Review & Optimization Guidelines

## Syntax and Logical Error Prevention
- Always use strict equality (`===` and `!==`) instead of loose equality (`==` and `!=`) to avoid unexpected type coercion bugs.
- Prefer `const` by default and `let` only when reassignment is required; avoid `var` (function-scoped hoisting issues).
- Always handle rejected Promises with `try/catch` around `await` or `.catch()` on Promise chains.
- Check for `null` / `undefined` safely using optional chaining (`?.`) and nullish coalescing (`??`) rather than `||` when `0`, `""`, or `false` are valid values.
- Avoid mutating function parameters, React state, or arrays in place when pure copies (`map`, `filter`, spread) are expected.

## Security Vulnerability Best Practices
- Never pass untrusted user input to `eval()`, `new Function()`, or `setTimeout(string)`.
- Prevent Cross-Site Scripting (XSS) by avoiding `element.innerHTML = ...`, `document.write()`, and un-sanitized `dangerouslySetInnerHTML`; prefer `textContent` or framework escaping.
- Validate and sanitize user inputs before building URLs, DOM attributes, or backend requests, and never store secrets/API keys in frontend JavaScript bundles.
- Use `Object.hasOwn()` or `Map` instead of plain object lookups with untrusted keys to avoid prototype pollution bugs.

## Time and Space Complexity Optimization
- Replace nested `array.includes()` or `array.find()` calls inside loops (O(n^2)) with a `Set` or `Map` for O(1) lookups.
- Avoid calling `JSON.parse(JSON.stringify(...))` inside hot loops; use `structuredClone` or shallow updates when appropriate.
- Batch DOM reads and writes, debounce expensive input handlers, and clean up event listeners, timers, and subscriptions to avoid memory leaks.
- Use `Promise.all()` for independent asynchronous operations instead of sequential `await` in a loop.

## Duplicate Code and Maintainability
- Extract repeated data-transformation, validation, or API fetch logic into reusable utility modules.
- Use early returns to reduce deep `if/else` nesting and keep functions concise and readable.
