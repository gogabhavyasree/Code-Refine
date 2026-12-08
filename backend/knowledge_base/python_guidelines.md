# Python Code Review & Optimization Guidelines

## Syntax and Logical Error Prevention
- Avoid mutable default arguments such as `def process(items=[])`; use `None` and initialize inside the function body.
- Use `is None` and `is not None` instead of `== None` or `!= None`.
- Avoid bare `except:` clauses; always catch specific exceptions (e.g., `except ValueError as exc:`) so KeyboardInterrupt and unexpected bugs are not swallowed.
- Close files, database connections, and locks using `with` context managers to prevent resource leaks.
- Check loop boundaries, off-by-one slicing (`range(len(arr))`), and variable shadowing of built-ins like `list`, `dict`, `id`, or `set`.

## Security Vulnerability Best Practices
- Never pass untrusted input to `eval()`, `exec()`, or `pickle.loads()`.
- Avoid `subprocess.run(..., shell=True)` with user-controlled strings; pass an argument list instead.
- Always use parameterized SQL queries (`cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))`) instead of f-strings or string concatenation.
- Load secrets, tokens, and API keys from environment variables (`os.getenv`) rather than hardcoding credentials in source code.
- Validate and sanitize file paths to prevent path traversal vulnerabilities.

## Time and Space Complexity Optimization
- Replace nested membership checks (`x in my_list` inside a loop, O(n^2)) with a `set` or `dict` for O(1) average lookup time.
- Use `collections.Counter`, `collections.defaultdict`, or hash maps instead of nested `for i ... for j` loops when counting or finding duplicates.
- Prefer generator expressions (`sum(x * x for x in nums)`) over intermediate lists when iterating large datasets to reduce memory usage from O(n) to O(1).
- Use `"".join(parts)` instead of repeated string concatenation inside loops (which can degrade to O(n^2)).

## Duplicate Code and Maintainability
- Extract repeated logic blocks across functions or branches into well-named helper functions or decorators.
- Follow PEP 8 naming conventions (`snake_case` for functions/variables, `PascalCase` for classes), keep functions focused, and add concise docstrings and type hints.
