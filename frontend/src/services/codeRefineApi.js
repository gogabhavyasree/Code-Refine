import { getAuthSession } from './authApi';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const ANALYSIS_OPTIONS = [
  {
    id: 'syntax_logical',
    label: 'Syntax and Logical Error Detection',
  },
  {
    id: 'security_vulnerability',
    label: 'Security Vulnerability Detection',
  },
  {
    id: 'time_space_complexity',
    label: 'Time and Space Complexity Analysis',
  },
];

export const DEFAULT_ANALYSIS_OPTIONS = ANALYSIS_OPTIONS.map((opt) => opt.label);

function buildHeaders() {
  const headers = {
    'Content-Type': 'application/json',
  };
  const session = getAuthSession();
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return headers;
}

async function requestEndpoint(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: buildHeaders(),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(
      `Unable to connect to FastAPI backend at ${API_BASE_URL}${path}. Make sure your Python server is running.`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const detail = data?.detail || data?.message || data?.error;
    const retryAfter = Number(response.headers.get('retry-after')) || null;

    if (response.status === 429) {
      const rateMsg =
        typeof detail === 'string' && detail.trim()
          ? detail.trim()
          : 'AI service is temporarily busy due to rate limits. Please wait a few seconds and click Retry.';
      const err = new Error(rateMsg);
      err.status = 429;
      err.isRateLimit = true;
      err.retryAfter = retryAfter;
      throw err;
    }

    if (typeof detail === 'string' && detail.trim()) {
      const err = new Error(detail.trim());
      err.status = response.status;
      err.isRateLimit = detail.toLowerCase().includes('rate limit');
      throw err;
    }

    if ((response.status === 404 || response.status === 405) && !data) {
      throw new Error(
        `Backend API endpoint ${path} is unavailable (${response.status}) because FastAPI is not deployed at this URL. Deploy your FastAPI backend and set VITE_API_BASE_URL in Vercel Environment Variables.`
      );
    }

    if ([500, 502, 503, 504].includes(response.status)) {
      throw new Error(
        `CodeRefine FastAPI backend is temporarily unavailable (${response.status}) for ${path}. Please try again.`
      );
    }

    throw new Error(`Request to ${path} failed with status ${response.status}.`);
  }

  if (!data || typeof data !== 'object') {
    throw new Error(`Received an unexpected empty response from ${path}.`);
  }

  return data;
}

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

/**
 * Normalize FastAPI /review and /optimize payloads without fabricating missing fields.
 */
export function normalizeAnalysisResult(data, kind, requestedOptions = []) {
  const bugs = toArray(data.bugs);
  const errors = toArray(data.errors);
  const syntaxLogicalErrors = toArray(
    data.syntax_logical_errors ?? data.syntax_errors ?? data.logical_errors
  );
  const securityVulnerabilities = toArray(
    data.security_vulnerabilities ?? data.security_issues ?? data.vulnerabilities
  );
  const duplicateCode = toArray(
    data.duplicate_code ?? data.duplicates ?? data.duplicate_blocks
  );
  const complexityAnalysis =
    data.complexity_analysis ?? data.time_space_complexity ?? data.complexity ?? null;

  const qualityIssues = toArray(
    data.quality_issues ?? data.code_quality_issues ?? data.code_quality ?? data.issues
  );
  const optimizedCode =
    typeof data.optimized_code === 'string'
      ? data.optimized_code
      : typeof data.refactored_code === 'string'
      ? data.refactored_code
      : '';

  const rawExplanations =
    data.ai_explanations ?? data.explanations ?? data.explanation ?? data.summary ?? null;
  const explanations = toArray(rawExplanations);
  const responseOptions = toArray(data.analysis_options);

  return {
    kind,
    language: data.language || '',
    originalCode:
      typeof data.original_code === 'string'
        ? data.original_code
        : typeof data.code === 'string'
        ? data.code
        : '',
    score: data.quality_score ?? data.score ?? null,
    requestedOptions: responseOptions.length > 0 ? responseOptions : requestedOptions,
    bugs,
    errors,
    syntaxLogicalErrors,
    securityVulnerabilities,
    complexityAnalysis,
    duplicateCode,
    qualityIssues,
    optimizedCode,
    explanations,
    raw: data,
    timestamp: data.created_at || data.timestamp || new Date().toISOString(),
  };
}

export async function reviewCode({ code, language, analysisOptions }) {
  const optionsPayload =
    Array.isArray(analysisOptions) && analysisOptions.length > 0
      ? analysisOptions
      : DEFAULT_ANALYSIS_OPTIONS;

  const data = await requestEndpoint('/review', {
    method: 'POST',
    body: {
      code,
      language,
      analysis_options: optionsPayload,
    },
  });
  return normalizeAnalysisResult(data, 'review', optionsPayload);
}

export async function optimizeCode({ code, language }) {
  const data = await requestEndpoint('/optimize', {
    method: 'POST',
    body: { code, language },
  });
  return normalizeAnalysisResult(data, 'optimize');
}

export async function convertCode({ code, sourceLanguage, targetLanguage }) {
  const data = await requestEndpoint('/convert', {
    method: 'POST',
    body: {
      code,
      source_language: sourceLanguage,
      target_language: targetLanguage,
    },
  });

  return {
    id: data.id,
    sourceLanguage: data.source_language || sourceLanguage,
    targetLanguage: data.target_language || targetLanguage,
    originalCode: data.original_code ?? code,
    convertedCode:
      typeof data.converted_code === 'string' ? data.converted_code : '',
    explanation: toArray(data.explanation ?? data.ai_explanations),
    keyDifferences: toArray(data.key_differences),
    ragReferences: toArray(data.rag_references),
    timestamp: data.created_at || new Date().toISOString(),
  };
}

export async function fetchReviewHistory() {
  const data = await requestEndpoint('/history', {
    method: 'GET',
  });

  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data.history)
    ? data.history
    : Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.reviews)
    ? data.reviews
    : [];

  // Ensure Review History strictly contains only Code Review records
  return rawList.filter(
    (item) => String(item?.type || 'Review').trim().toLowerCase() === 'review'
  );
}

export async function fetchOptimizationHistory() {
  const data = await requestEndpoint('/optimizations', {
    method: 'GET',
  });

  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data.optimizations)
    ? data.optimizations
    : Array.isArray(data.items)
    ? data.items
    : [];

  return rawList.filter(
    (item) => String(item?.type || '').trim().toLowerCase() === 'optimize'
  );
}

export async function deleteReviewHistoryItem(reviewId) {
  if (reviewId === undefined || reviewId === null) {
    throw new Error('Cannot delete record: missing history ID.');
  }
  return requestEndpoint(`/history/${encodeURIComponent(reviewId)}`, {
    method: 'DELETE',
  });
}

export async function clearReviewHistory() {
  return requestEndpoint('/history', {
    method: 'DELETE',
  });
}
