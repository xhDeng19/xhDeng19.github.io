(() => {
    const counts = new Map();
    const pending = new Map();
    const cacheLifetime = 60 * 60 * 1000;

    function cachedCount(id) {
        if (!counts.has(id)) {
            try {
                const stored = localStorage.getItem(`semanticScholarCitationCount:${id}`);
                if (stored) counts.set(id, JSON.parse(stored));
            } catch {
                // The in-memory cache also works when browser storage is unavailable.
            }
        }
        return counts.get(id);
    }

    async function refreshCounts(ids) {
        try {
            const response = await fetch('https://api.semanticscholar.org/graph/v1/paper/batch?fields=citationCount', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ids})
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const papers = await response.json();
            papers.forEach((paper, index) => {
                if (!paper || !Number.isFinite(paper.citationCount)) return;
                const id = ids[index];
                const record = {citationCount: paper.citationCount, timestamp: Date.now()};
                counts.set(id, record);
                try {
                    localStorage.setItem(`semanticScholarCitationCount:${id}`, JSON.stringify(record));
                } catch {
                    // Counts remain available for this visit.
                }
            });
        } catch (error) {
            console.error('Error fetching Semantic Scholar data:', error);
        } finally {
            ids.forEach(id => pending.delete(id));
        }
    }

    function populateCitations(scope) {
        const elements = scope.querySelectorAll('[data-semantic-scholar-id]:not([data-semantic-scholar-id=""])');
        const ids = new Set(Array.from(elements, element => element.dataset.semanticScholarId.toLowerCase()));
        const missing = Array.from(ids).filter(id => {
            const record = cachedCount(id);
            return !pending.has(id) && (!record || Date.now() - record.timestamp >= cacheLifetime);
        });
        if (missing.length) {
            const request = refreshCounts(missing);
            missing.forEach(id => pending.set(id, request));
        }

        elements.forEach(element => {
            const id = element.dataset.semanticScholarId.toLowerCase();
            const showCount = () => {
                const record = cachedCount(id);
                if (!record) return;
                const href = `https://www.semanticscholar.org/paper/${encodeURIComponent(id)}`;
                const count = Number(record.citationCount).toLocaleString();
                element.innerHTML = `<a class="badge badge-pill badge-publication badge-info" href="${href}" target="_blank"><i class="ai ai-semantic-scholar"></i> ${count} citations</a>`;
            };
            showCount();
            if (pending.has(id)) pending.get(id).then(showCount);
        });
    }

    populateCitations(document);
    document.addEventListener('sectionchange', ({ detail: { main, firstVisit } }) => {
        if (firstVisit) populateCitations(main);
    });
})();
