## Fallow: 6 findings found

### Unused files (1)

- `src/component/recipe/index.ts`

### Unused exports (1)

- `src/component/module/tool/toolConfig.schema.ts`
  - :16 `parserDataFormatIdSchema`

### Unused devDependencies (4)

- `@tanstack/oracles`
- `fake-indexeddb`
- `iconv-lite`
- `jschardet`


## Fallow: no code duplication found

## Vital Signs

| Metric | Value |
|:-------|------:|
| Total LOC | 5959 |
| Avg Cyclomatic | 3.1 |
| P90 Cyclomatic | 7 |
| Cyclomatic units | Functions: 238, module scopes: 2, templates: 0 |
| Module-scope max cyclomatic (aggregate only) | 8 |
| Dead Files | 1.7% |
| Dead Exports | 0.2% |
| Maintainability (avg) | 91.8 |
| Hotspots (since 12 months) | 1 |
| Circular Deps | 0 |
| Unused Deps | 4 |

## Fallow: 4 high complexity functions

| File | Function | Severity | Cyclomatic | Cognitive | CRAP | Lines |
|:-----|:---------|:---------|:-----------|:----------|:-----|:------|
| `src/component/module/connector/objectParsing.ts:60` | `buildPreviewObjectResult` | critical | 64 **!** | 27 **!** | 64.0 **!** | 204 |
| `src/component/module/connector/objectParsing.ts:690` | `<arrow>` | moderate | 15 | 20 **!** | - | 36 |
| `src/component/module/tool/delimitedText.ts:58` | `determineValueDelimiter` | moderate | 15 | 17 **!** | - | 44 |
| `scripts/documentEncodings.ts:17` | `rows` | moderate | 5 | 4 | 30.0 **!** | 2 |

**!** marks the dimension that breached.

**59** files, **238** functions analyzed (thresholds: cyclomatic > 20, cognitive > 15, CRAP >= 30.0)

### File Health Scores (25 files)

| File | Maintainability | Fan-in | Fan-out | Dead Code | Density | Risk |
|:-----|:---------------|:-------|:--------|:----------|:--------|:-----|
| `src/component/module/connector/objectParsing.ts` | 85.0 | 1 | 5 | 0% | 0.26 | 64.0 |
| `scripts/documentEncodings.ts` | 95.2 | 0 | 0 | 0% | 0.19 | 30.0 |
| `src/utilities/index.ts` | 92.2 | 1 | 0 | 0% | 0.26 | 17.0 |
| `src/component/module/tool/index.ts` | 81.1 | 7 | 11 | 0% | 0.30 | 16.0 |
| `src/component/module/tool/delimitedText.ts` | 86.6 | 1 | 2 | 0% | 0.30 | 15.0 |
| `src/errors/index.ts` | 91.0 | 8 | 0 | 0% | 0.30 | 13.8 |
| `scripts/checkBrowserDecoding.ts` | 93.1 | 0 | 0 | 0% | 0.23 | 12.0 |
| `src/component/module/connector/objectFetching.ts` | 90.6 | 1 | 1 | 0% | 0.22 | 9.0 |
| `src/component/module/connector/index.ts` | 87.2 | 6 | 17 | 0% | 0.04 | 8.0 |
| `src/component/module/connector/tableSchema.ts` | 89.6 | 1 | 2 | 0% | 0.20 | 7.0 |
| `src/component/module/connector/webLock.ts` | 91.6 | 1 | 0 | 0% | 0.31 | 7.0 |
| `src/locale/label.ts` | 93.5 | 11 | 0 | 0% | 0.24 | 7.0 |
| `src/component/module/connector/storePath.ts` | 95.8 | 1 | 0 | 0% | 0.39 | 7.0 |
| `src/component/module/connector/storeErrors.ts` | 93.0 | 1 | 1 | 0% | 0.25 | 6.0 |
| `src/component/dataView/index.ts` | 92.7 | 11 | 4 | 0% | 0.03 | 5.0 |
| `src/component/module/connector/nodeErrors.ts` | 93.7 | 1 | 1 | 0% | 0.18 | 5.0 |
| `src/component/module/connector/localFolders.ts` | 92.2 | 1 | 0 | 0% | 0.26 | 4.0 |
| `src/component/index.ts` | 92.9 | 14 | 2 | 0% | 0.09 | 4.0 |
| `src/locale/index.ts` | 88.7 | 5 | 2 | 0% | 0.23 | 3.0 |
| `src/component/module/connector/storeValues.ts` | 92.6 | 1 | 2 | 0% | 0.28 | 3.0 |
| `src/encoding/index.ts` | 95.4 | 7 | 1 | 0% | 0.06 | 3.0 |
| `src/component/module/engine/index.ts` | 91.3 | 2 | 6 | 0% | 0.03 | 2.0 |
| `src/component/module/presenter/index.ts` | 91.9 | 1 | 5 | 0% | 0.03 | 2.0 |
| `vite.config.ts` | 99.5 | 0 | 0 | 0% | 0.02 | 2.0 |
| `src/schema.ts` | 98.8 | 6 | 0 | 0% | 0.18 | 1.0 |

**Average maintainability index:** 91.8/100

### Hotspots (19 files, since 12 months)

| File | Score | Commits | Churn | Density | Fan-in | Trend |
|:-----|:------|:--------|:------|:--------|:-------|:------|
| `src/component/module/connector/objectParsing.ts` | 59.6 | 52 | 2077 | 0.26 | 1 | stable |
| `src/component/module/tool/index.ts` | 42.5 | 36 | 380 | 0.30 | 7 | accelerating |
| `src/errors/index.ts` | 18.2 | 60 | 1193 | 0.30 | 8 | cooling |
| `src/component/module/connector/index.ts` | 12.9 | 95 | 1776 | 0.04 | 6 | accelerating |
| `src/utilities/index.ts` | 12.5 | 22 | 800 | 0.26 | 1 | stable |
| `src/component/module/tool/delimitedText.ts` | 9.6 | 8 | 185 | 0.30 | 1 | cooling |
| `src/component/dataView/index.ts` | 8.3 | 116 | 3440 | 0.03 | 11 | stable |
| `src/locale/index.ts` | 8.3 | 28 | 359 | 0.23 | 5 | cooling |
| `scripts/documentEncodings.ts` | 5.8 | 8 | 93 | 0.19 | 0 | cooling |
| `src/component/module/connector/objectFetching.ts` | 5.6 | 5 | 222 | 0.22 | 1 | stable |
| `src/component/module/connector/webLock.ts` | 3.8 | 3 | 70 | 0.31 | 1 | accelerating |
| `src/component/index.ts` | 3.1 | 24 | 262 | 0.09 | 14 | stable |
| `scripts/checkBrowserDecoding.ts` | 3.0 | 4 | 171 | 0.23 | 0 | cooling |
| `src/locale/label.ts` | 2.7 | 3 | 52 | 0.24 | 11 | cooling |
| `src/encoding/index.ts` | 2.6 | 16 | 972 | 0.06 | 7 | accelerating |
| `vite.config.ts` | 1.2 | 35 | 228 | 0.02 | 0 | stable |
| `src/component/module/engine/index.ts` | 1.0 | 12 | 109 | 0.03 | 2 | stable |
| `src/component/module/presenter/index.ts` | 1.0 | 18 | 171 | 0.03 | 1 | stable |
| `src/schema.ts` | 0.8 | 5 | 24 | 0.18 | 6 | cooling |

*6 files excluded (< 3 commits)*

### Hidden Change Coupling (14 pairs, since 12 months)

| File A | File B | Degree | Shared | Commits A | Commits B | Strong |
|:-------|:-------|:-------|:-------|:----------|:----------|:-------|
| `src/component/module/cookbook/index.ts` | `src/component/module/index.ts` | 71% | 5 | 6 | 8 | **strong** |
| `src/component/module/index.ts` | `src/component/module/presenter/presenterConfig.schema.ts` | 60% | 6 | 8 | 12 | **strong** |
| `src/component/module/cookbook/cookbookConfig.schema.ts` | `src/component/module/presenter/presenterConfig.schema.ts` | 56% | 5 | 6 | 12 | **strong** |
| `scripts/documentEncodings.ts` | `src/encoding/index.ts` | 50% | 6 | 8 | 16 | **strong** |
| `src/component/module/index.ts` | `src/component/module/presenter/index.ts` | 46% | 6 | 8 | 18 |  |
| `src/component/module/connector/connectorConfig.schema.ts` | `src/component/module/presenter/presenterConfig.schema.ts` | 45% | 9 | 28 | 12 |  |
| `src/component/index.ts` | `src/component/module/index.ts` | 44% | 7 | 24 | 8 |  |
| `src/component/index.ts` | `src/component/module/presenter/presenterConfig.schema.ts` | 39% | 7 | 24 | 12 |  |
| `src/component/index.ts` | `src/locale/index.ts` | 38% | 10 | 24 | 28 |  |
| `src/component/index.ts` | `src/component/module/moduleConfig.schema.ts` | 38% | 7 | 24 | 13 |  |
| `src/component/eventQuery/index.ts` | `src/component/module/presenter/index.ts` | 36% | 5 | 10 | 18 |  |
| `src/component/module/connector/connectorConfig.schema.ts` | `src/component/module/index.ts` | 33% | 6 | 28 | 8 |  |
| `src/component/module/moduleConfig.schema.ts` | `src/component/module/presenter/index.ts` | 32% | 5 | 13 | 18 |  |
| `src/index.ts` | `vite.config.ts` | 31% | 8 | 16 | 35 |  |

*Files that change together in the commit history with no import between them.*

### Refactoring Targets (2)

| Efficiency | Category | Effort / Confidence | File | Recommendation |
|:-----------|:---------|:--------------------|:-----|:---------------|
| 7.2 | hidden coupling | low / medium | `scripts/documentEncodings.ts` | Changes with index.ts in 6 commits (50% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 6.5 | hidden coupling | medium / medium | `src/encoding/index.ts` | Changes with documentEncodings.ts in 6 commits (50% coupling) without an import, make the dependency explicit or move the shared logic into one module |

---

<details><summary>Metric definitions</summary>

- **MI**: Maintainability Index (0–100, higher is better)
- **Order**: risk-aware triage order using the larger of low-MI concern and CRAP risk
- **Fan-in**: files that import this file (blast radius)
- **Fan-out**: files this file imports (coupling)
- **Dead Code**: % of value exports with zero references
- **Density**: cyclomatic complexity / lines of code
- **Risk**: max CRAP score for the file; low <15, moderate 15-30, high >=30
- **Score**: churn × complexity (0–100, higher = riskier)
- **Commits**: commits in the analysis window
- **Churn**: total lines added + deleted
- **Trend**: accelerating / stable / cooling
- **Efficiency**: priority / effort (higher = better quick-win value, default sort)
- **Category**: recommendation type (churn+complexity, high impact, dead code, complexity, coupling, circular dep)
- **Effort**: estimated effort (low / medium / high) based on file size, function count, and fan-in
- **Confidence**: recommendation reliability (high = deterministic analysis, medium = heuristic, low = git-dependent)

[Full metric reference](https://fallow.tools/docs/explanations/health/)

</details>

