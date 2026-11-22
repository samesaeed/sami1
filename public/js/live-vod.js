        // 5. Smart Series & Movies Bouquets Grid Navigation System (شبكة أقسام المسلسلات والأفلام الذكية)
        let currentSeriesGenreFilter = 'all';
        let currentMoviesGenreFilter = 'all';
        let isViewingSeriesTopicsGrid = true;
        let isViewingMoviesTopicsGrid = true;

        function classifySeriesTopic(t) {
            const rawName = String(t.name || '');
            const idStr = String(t.id || '');
            const isMtv = idStr.startsWith('mtv_');
            const source = isMtv ? 'masstv' : 'source1';
            const sourceLabel = isMtv ? 'MASSTV' : 'المصدر 1';
            const cleanName = rawName
                .replace(/^📺\s*المصدر\s*1\s*•\s*/i, '')
                .replace(/^🔥\s*المصدر\s*2\s*\(MASSTV\)\s*•\s*/i, '')
                .replace(/^🔥\s*المصدر\s*2\s*•\s*/i, '')
                .replace(/\s*\(شامل\)\s*/g, '')
                .trim() || rawName;
            const lower = cleanName.toLowerCase();

            let priority = 200;
            let cat = 'other';
            let catLabel = '📺 باقة مسلسلات';
            let icon = '📺';

            if (idStr === 'all_series_combined') {
                priority = 1;
                cat = 'all';
                catLabel = '🌟 المكتبة الشاملة';
                icon = '🌟';
            } else if (idStr === 'most_watched' || lower.includes('أكثر') || lower.includes('most') || lower.includes('رواج') || lower.includes('trending')) {
                priority = 2;
                cat = 'trending';
                catLabel = '🔥 الأكثر مشاهدة ورواجاً';
                icon = '🔥';
            } else if (lower.includes('تركي') || lower.includes('turk') || lower.includes('مدبلج') || lower.includes('عشق')) {
                priority = 3;
                cat = 'turkish';
                catLabel = '🇹🇷 مسلسلات تركية';
                icon = '🇹🇷';
            } else if (lower.includes('عربي') || lower.includes('عربيه') || lower.includes('عربية') || lower.includes('مصري') || lower.includes('سوري') || lower.includes('خليجي') || lower.includes('شامي') || lower.includes('لبناني') || lower.includes('يمني') || lower.includes('شاهد') || lower.includes('shahid') || lower.includes('watch it')) {
                priority = 4;
                cat = 'arabic';
                catLabel = '🌍 مسلسلات عربية وشاهد';
                icon = '🌍';
            } else if (lower.includes('أجنبي') || lower.includes('اجنبي') || lower.includes('انجليزي') || lower.includes('امريكي') || lower.includes('netflix') || lower.includes('نتفلكس') || lower.includes('نتفليكس') || lower.includes('hbo') || lower.includes('marvel') || lower.includes('english') || lower.includes('foreign')) {
                priority = 5;
                cat = 'foreign';
                catLabel = '🎬 مسلسلات عالمية ونتفليكس';
                icon = '🎬';
            } else if (lower.includes('آسيوي') || lower.includes('اسيوي') || lower.includes('كوري') || lower.includes('ياباني') || lower.includes('صيني') || lower.includes('هندي') || lower.includes('أنمي') || lower.includes('انمي') || lower.includes('anime') || lower.includes('كرتون') || lower.includes('أطفال') || lower.includes('اطفال') || lower.includes('korean') || lower.includes('asian')) {
                priority = 6;
                cat = 'asian_anime';
                catLabel = '🎌 آسيوية وأنمي';
                icon = '🎌';
            } else if (lower.includes('رمضان') || lower.includes('ramadan') || lower.includes('2026') || lower.includes('2025')) {
                priority = 60;
                cat = 'ramadan';
                catLabel = '🌙 مسلسلات رمضان';
                icon = '🌙';
            }

            let displayName = cleanName;
            if (idStr === 'all_series_combined') displayName = 'كل المسلسلات الحديثة والمميزة';
            else if (idStr === 'most_watched') displayName = 'المسلسلات الأكثر مشاهدة ورواجاً 🔥';
            else if (idStr === 'Laroza_turkish_series') displayName = 'المسلسلات التركية الحصرية';
            else if (idStr === 'Laroza_arabic_series') displayName = 'مسلسلات عربية وشاهد VIP';
            else if (idStr === 'Laroza_international_series') displayName = 'مسلسلات عالمية ونتفليكس';

            return {
                id: t.id,
                name: displayName,
                rawName,
                image: t.image || '',
                priority,
                isVip: priority <= 4,
                cat,
                catLabel,
                icon,
                source,
                sourceLabel,
                isSeries: true
            };
        }

        function classifyMovieTopic(t) {
            const rawName = String(t.name || '');
            const idStr = String(t.id || '');
            const isMtv = idStr.startsWith('mtv_');
            const source = isMtv ? 'masstv' : 'source1';
            const sourceLabel = isMtv ? 'MASSTV' : 'المصدر 1';
            const cleanName = rawName
                .replace(/^🎬\s*المصدر\s*1\s*•\s*/i, '')
                .replace(/^🔥\s*المصدر\s*2\s*\(MASSTV\)\s*•\s*/i, '')
                .replace(/^🔥\s*المصدر\s*2\s*•\s*/i, '')
                .replace(/\s*\(شامل\)\s*/g, '')
                .trim() || rawName;
            const lower = cleanName.toLowerCase();

            let priority = 200;
            let cat = 'other';
            let catLabel = '🎬 باقة أفلام';
            let icon = '🎬';

            if (idStr === 'all_movies_combined') {
                priority = 1;
                cat = 'vip';
                catLabel = '🌟 المكتبة الشاملة';
                icon = '🌟';
            } else if (lower.includes('عربي') || lower.includes('عربية') || lower.includes('مصري') || lower.includes('خليجي') || lower.includes('سعودي')) {
                priority = 2;
                cat = 'arabic';
                catLabel = '🌍 أفلام عربية';
                icon = '🌍';
            } else if (lower.includes('أكشن') || lower.includes('اكشن') || lower.includes('action') || lower.includes('إثارة') || lower.includes('اثارة') || lower.includes('رعب') || lower.includes('horror') || lower.includes('خيال') || lower.includes('أجنبي') || lower.includes('اجنبي') || lower.includes('netflix') || lower.includes('نتفلكس') || lower.includes('marvel') || lower.includes('box office') || lower.includes('2026') || lower.includes('2025') || lower.includes('4k') || lower.includes('مترجم')) {
                priority = 3;
                cat = 'foreign';
                catLabel = '🔥 أفلام أجنبية وأكشن';
                icon = '🔥';
            } else if (lower.includes('تركي') || lower.includes('turk') || lower.includes('هندي') || lower.includes('indian') || lower.includes('bollywood') || lower.includes('آسيوي') || lower.includes('اسيوي') || lower.includes('كوري')) {
                priority = 4;
                cat = 'turkish_asian';
                catLabel = '🇹🇷 تركية وهندية وآسيوية';
                icon = '🎭';
            } else if (lower.includes('أنمي') || lower.includes('انمي') || lower.includes('anime') || lower.includes('كرتون') || lower.includes('أطفال') || lower.includes('اطفال') || lower.includes('مدبلج') || lower.includes('ديزني') || lower.includes('disney') || lower.includes('عائلي')) {
                priority = 5;
                cat = 'kids_anime';
                catLabel = '🎈 أنمي وعائلية';
                icon = '🎈';
            }

            return {
                id: t.id,
                name: idStr === 'all_movies_combined' ? 'كل الأفلام الحديثة والمميزة' : cleanName,
                rawName,
                image: t.image || '',
                priority,
                isVip: priority <= 3,
                cat,
                catLabel,
                icon,
                source,
                sourceLabel
            };
        }

        function renderSeriesTopSourceBar() {
            const srcBar = document.getElementById('seriesTopSourceBar');
            if (srcBar) srcBar.style.display = 'none';
        }

        function renderMoviesTopSourceBar() {
            const srcBar = document.getElementById('moviesTopSourceBar');
            if (srcBar) srcBar.style.display = 'none';
        }

        function renderSeriesCategoriesGrid(topicsList) {
            isViewingSeriesTopicsGrid = true;
            renderSeriesTopSourceBar();
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            quick9SubFilters.style.display = 'none';

            channelsSectionTitle.textContent = 'مكتبة المسلسلات الشاملة';
            channelsSectionSub.textContent = 'جميع باقات المسلسلات من المصدرين معروضة في صفوف سينمائية مع الحلقات والمواسم الكاملة';
            if (globalSmartSearchInput) {
                globalSmartSearchInput.placeholder = 'ابحث عن أي مسلسل عربي أو تركي أو أجنبي في كل الباقات...';
            }

            const { navBar, catBar } = ensureBouquetsHelperBars();

            // Check if user has a recently watched series to show a quick "Continue Watching" bar
            const lastSeries = readLocalCache('shabab_last_watched_series', null);
            if (lastSeries && lastSeries.show && lastSeries.show.id && lastSeries.show.name) {
                navBar.style.display = 'flex';
                navBar.innerHTML = `
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <span style="font-size:11.5px;font-weight:900;color:#fcd34d;">▶️ متابعة المشاهدة:</span>
                        <span style="font-size:12px;font-weight:800;color:#fff;">${escapeHtml(lastSeries.show.name)} ${lastSeries.epTitle ? `(${escapeHtml(lastSeries.epTitle)})` : ''}</span>
                    </div>
                    <button type="button" class="back-to-bouquets-btn" id="continueLastSeriesBtn" style="background:linear-gradient(135deg,#059669,#10b981);">
                        <span>فتح حلقات المسلسل ◂</span>
                    </button>
                `;
                const contBtn = document.getElementById('continueLastSeriesBtn');
                if (contBtn) {
                    contBtn.onclick = () => {
                        openVodShowOrPlayMovie(lastSeries.show, false);
                    };
                }
            } else {
                navBar.style.display = 'none';
            }

            // Filter out technical source-level duplicates (`source1_all_series`, `mtv_cat_series_all`, `all_series_combined`)
            const enriched = (topicsList || vodTopicsCache || [])
                .filter(t => t && t.id !== 'sports_highlights' && t.id !== 'source1_all_series' && t.id !== 'mtv_cat_series_all' && t.id !== 'all_series_combined')
                .map((t, idx) => {
                    const info = classifySeriesTopic(t);
                    info.origIdx = idx;
                    info.isSeries = true;
                    return info;
                })
                .sort((a, b) => {
                    if (a.priority !== b.priority) return a.priority - b.priority;
                    return a.origIdx - b.origIdx;
                });

            catBar.style.display = 'flex';
            const genres = [
                { id: 'all', label: '🌟 كل باقات المسلسلات' },
                { id: 'source1', label: '📺 باقات المصدر 1' },
                { id: 'masstv', label: '🔥 باقات MASSTV' },
                { id: 'turkish', label: '🇹🇷 المسلسلات التركية' },
                { id: 'arabic', label: '🌍 المسلسلات العربية' },
                { id: 'foreign', label: '🎬 المسلسلات الأجنبية' },
                { id: 'asian_anime', label: '🎌 آسيوية وأنمي' },
                { id: 'ramadan', label: '🌙 مسلسلات رمضان' }
            ];
            catBar.innerHTML = '';
            genres.forEach(g => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `bouquet-cat-chip ${currentSeriesGenreFilter === g.id ? 'active' : ''}`;
                btn.textContent = g.label;
                btn.onclick = () => {
                    currentSeriesGenreFilter = g.id;
                    renderSeriesCategoriesGrid(topicsList);
                };
                catBar.appendChild(btn);
            });

            let filtered = enriched;
            if (currentSeriesGenreFilter === 'source1') {
                filtered = enriched.filter(b => b.source === 'source1');
            } else if (currentSeriesGenreFilter === 'masstv') {
                filtered = enriched.filter(b => b.source === 'masstv');
            } else if (currentSeriesGenreFilter !== 'all') {
                filtered = enriched.filter(b => b.cat === currentSeriesGenreFilter);
            }

            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = 'flex';
            channelsGrid.style.flexDirection = 'column';
            channelsGrid.style.gap = '22px';
            channelsGrid.innerHTML = '';

            if (filtered.length === 0) {
                channelsGrid.innerHTML = `<div style="padding: 30px; text-align: center; color: var(--text-muted); font-weight: 700;">لا توجد باقات مسلسلات مطابقة حالياً.</div>`;
                return;
            }

            const bouquetMap = {};
            const rowsFrag = document.createDocumentFragment();

            filtered.forEach(b => {
                bouquetMap[b.id] = b;
                const sec = document.createElement('section');
                sec.className = 'section-wrap';
                sec.id = `seriesBouquetSec_${b.id}`;
                sec.setAttribute('data-series-topic', b.id);
                sec.setAttribute('data-series-cat', b.cat);

                const badgeBg = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(168, 85, 247, 0.18)';
                const badgeColor = b.source === 'masstv' ? '#f87171' : '#c084fc';
                const badgeBorder = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(168, 85, 247, 0.38)';
                const sourceBadge = b.source === 'masstv' ? 'MASSTV' : 'المصدر 1';
                const rowIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>`;

                sec.innerHTML = `
                    <div class="section-header">
                        <div class="section-title-wrap">
                            <div class="section-icon-badge" style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">${rowIconSvg}</div>
                            <h2 class="section-title">${escapeHtml(b.name)}</h2>
                            <span class="fast-ch-badge" style="margin-right: 6px;">${sourceBadge}</span>
                        </div>
                        <span class="section-more-link" id="seriesOpenBouquetBtn_${b.id}">عرض الكل ◂</span>
                    </div>
                    <div class="scroll-row" id="seriesBouquetRow_${b.id}">
                        <div style="padding: 24px; color: #94a3b8; font-weight: 800; font-size: 12.5px;">جاري جلب مسلسلات "${escapeHtml(b.name)}"...</div>
                    </div>
                `;
                rowsFrag.appendChild(sec);
            });

            channelsGrid.appendChild(rowsFrag);

            // Bind "عرض الكل" buttons to open single category grid
            filtered.forEach(b => {
                const openBtn = document.getElementById(`seriesOpenBouquetBtn_${b.id}`);
                if (openBtn) {
                    openBtn.onclick = () => openSingleSeriesCategory(b.id, b.name, topicsList);
                }
            });

            // Lazy row loader for optimal 60fps performance
            const loadedRows = new Set();
            async function loadSeriesBouquetRow(topicId, rowEl) {
                if (!rowEl || loadedRows.has(topicId)) return;
                loadedRows.add(topicId);

                const cacheKey = `shabab_series_row_${topicId}`;
                const cached = readLocalCache(cacheKey, null);
                if (Array.isArray(cached) && cached.length > 0) {
                    renderHomeBouquetPosterRow(rowEl, cached, bouquetMap[topicId], false, false);
                    setupSeriesRowHorizontalPagination(rowEl, topicId, bouquetMap[topicId], cached);
                    return;
                }

                try {
                    const res = await fetch(`${API_BASE}/api/series/shows?topicId=${encodeURIComponent(topicId)}&page=1`);
                    const data = await res.json();
                    const shows = (data && Array.isArray(data.shows)) ? data.shows : [];
                    if (shows.length > 0) {
                        writeLocalCache(cacheKey, shows);
                        renderHomeBouquetPosterRow(rowEl, shows, bouquetMap[topicId], false, false);
                        setupSeriesRowHorizontalPagination(rowEl, topicId, bouquetMap[topicId], shows);
                    } else {
                        rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">لا توجد مسلسلات في هذه الباقة حالياً.</div>`;
                    }
                } catch (e) {
                    rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">تعذر جلب محتوى الباقة مؤقتاً.</div>`;
                }
            }

            function setupSeriesRowHorizontalPagination(rowEl, topicId, bouquetObj, initialShows) {
                if (!rowEl) return;
                let currentPage = 1;
                let isFetchingNext = false;
                let reachedEnd = false;
                const seenKeys = new Set();
                (initialShows || []).forEach(s => {
                    const k = String((s && (s.id || s.name || s.title)) || '').trim();
                    if (k) seenKeys.add(k);
                });

                rowEl.addEventListener('scroll', async () => {
                    if (isFetchingNext || reachedEnd) return;
                    const lastCard = rowEl.lastElementChild;
                    if (!lastCard) return;
                    const rowRect = rowEl.getBoundingClientRect();
                    const lastRect = lastCard.getBoundingClientRect();
                    if (rowRect.left - lastRect.right < 650) {
                        isFetchingNext = true;
                        const nextPage = currentPage + 1;
                        try {
                            const res = await fetch(`${API_BASE}/api/series/shows?topicId=${encodeURIComponent(topicId)}&page=${nextPage}`);
                            const data = await res.json();
                            const rawShows = (data && Array.isArray(data.shows)) ? data.shows : [];
                            const newShows = [];
                            rawShows.forEach(s => {
                                const k = String((s && (s.id || s.name || s.title)) || '').trim();
                                if (k && !seenKeys.has(k)) {
                                    seenKeys.add(k);
                                    newShows.push(s);
                                }
                            });
                            if (newShows.length > 0) {
                                currentPage = nextPage;
                                renderHomeBouquetPosterRow(rowEl, newShows, bouquetObj, false, true);
                            } else {
                                reachedEnd = true;
                            }
                        } catch (e) {}
                        isFetchingNext = false;
                    }
                }, { passive: true });
            }

            // Load first 5 rows immediately
            filtered.slice(0, 5).forEach(b => {
                const rowEl = document.getElementById(`seriesBouquetRow_${b.id}`);
                loadSeriesBouquetRow(b.id, rowEl);
            });

            // Lazy load the rest with IntersectionObserver
            if ('IntersectionObserver' in window && filtered.length > 5) {
                const rowObserver = new IntersectionObserver((entries, obs) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            const rowEl = entry.target;
                            const tId = rowEl.getAttribute('data-topic-id');
                            obs.unobserve(rowEl);
                            loadSeriesBouquetRow(tId, rowEl);
                        }
                    });
                }, { rootMargin: '450px 0px' });

                filtered.slice(5).forEach(b => {
                    const rowEl = document.getElementById(`seriesBouquetRow_${b.id}`);
                    if (rowEl) {
                        rowEl.setAttribute('data-topic-id', b.id);
                        rowObserver.observe(rowEl);
                    }
                });
            } else {
                filtered.slice(5).forEach(b => {
                    const rowEl = document.getElementById(`seriesBouquetRow_${b.id}`);
                    loadSeriesBouquetRow(b.id, rowEl);
                });
            }
        }

        function openSingleSeriesCategory(topicId, topicName, topicsList) {
            isViewingSeriesTopicsGrid = false;
            currentVodTopicId = topicId;
            currentVodPage = 1;

            const allTopics = (topicsList || vodTopicsCache || []).filter(t => t && t.id !== 'sports_highlights' && t.id !== 'source1_all_series' && t.id !== 'mtv_cat_series_all');
            const found = allTopics.find(t => String(t.id) === String(topicId));
            const cleanTitle = topicName || (found ? classifySeriesTopic(found).name : 'قائمة المسلسلات');

            channelsSectionTitle.textContent = cleanTitle;
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';

            const { navBar, catBar } = ensureBouquetsHelperBars();
            catBar.style.display = 'none';
            navBar.style.display = 'flex';

            const optionsHtml = allTopics
                .map(t => {
                    const cName = classifySeriesTopic(t).name;
                    const sel = String(t.id) === String(topicId) ? 'selected' : '';
                    return `<option value="${escapeHtml(String(t.id))}" ${sel}>${escapeHtml(cName)}</option>`;
                })
                .join('');

            navBar.innerHTML = `
                <button type="button" class="back-to-bouquets-btn" id="backToSeriesCategoriesBtn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                    <span>العودة لصفوف المسلسلات ◂</span>
                </button>
                <div style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end;min-width:160px;">
                    <span style="font-size:11px;font-weight:800;color:var(--text-muted);white-space:nowrap;">انتقال لقسم:</span>
                    <select id="quickSeriesCatJumpSelect" class="quality-select" style="max-width:210px;width:100%;height:34px;font-size:11.5px;padding:0 10px;">
                        ${optionsHtml}
                    </select>
                </div>
            `;

            const backBtn = document.getElementById('backToSeriesCategoriesBtn');
            if (backBtn) {
                backBtn.onclick = () => {
                    renderSeriesCategoriesGrid(allTopics);
                };
            }

            const jumpSelect = document.getElementById('quickSeriesCatJumpSelect');
            if (jumpSelect) {
                jumpSelect.onchange = (e) => {
                    const nextId = e.target.value;
                    const nextObj = allTopics.find(t => String(t.id) === String(nextId));
                    const nextName = nextObj ? classifySeriesTopic(nextObj).name : '';
                    openSingleSeriesCategory(nextId, nextName, allTopics);
                };
            }

            fetchVodShowsByTopic(topicId, 1, false, currentHighlightLeague, false);
        }

        async function loadVodLibrary(forceTopicId) {
            if (forceTopicId === 'sports_highlights') {
                hideBouquetsHelperBars();
                currentVodTopicId = 'sports_highlights';
                fetchVodShowsByTopic('sports_highlights', 1, false, currentHighlightLeague, false);
                return;
            }

            channelsSectionTitle.textContent = 'قسم المسلسلات الشامل';
            channelsSectionSub.textContent = 'جميع المسلسلات العربية والتركية والأجنبية والرمضانية مسحوبة من المصدرين مع الحلقات الكاملة';
            quick9SubFilters.style.display = 'none';
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            const matchTopBar = document.getElementById('matchesTopTabsBar');
            if (matchTopBar) matchTopBar.style.display = 'none';
            const hlBar = document.getElementById('highlightLeagueSubBar');
            if (hlBar) hlBar.style.display = 'none';
            const masstvBar = document.getElementById('masstvTopTabsBar');
            if (masstvBar) masstvBar.style.display = 'none';
            renderSeriesTopSourceBar();
            renderMoviesTopSourceBar();

            if (!vodTopicsCache || vodTopicsCache.length === 0) {
                const cachedVodTopics = readLocalCache(CACHE_KEYS.VOD_TOPICS, []);
                if (Array.isArray(cachedVodTopics) && cachedVodTopics.length > 0) {
                    vodTopicsCache = cachedVodTopics.filter(t => t && t.id !== 'sports_highlights');
                }
            }

            if (!vodTopicsCache || vodTopicsCache.length === 0) {
                renderGridLoading('جاري جلب أقسام المسلسلات...');
                try {
                    const res = await fetch(`${API_BASE}/api/series/topics`);
                    const data = await res.json();
                    vodTopicsCache = ((data && data.topics) ? data.topics : []).filter(t => t && t.id !== 'sports_highlights');
                    if (vodTopicsCache.length > 0) {
                        writeLocalCache(CACHE_KEYS.VOD_TOPICS, vodTopicsCache);
                    }
                } catch (err) {
                    vodTopicsCache = [];
                }
            } else {
                vodTopicsCache = vodTopicsCache.filter(t => t && t.id !== 'sports_highlights');
                setTimeout(() => {
                    fetch(`${API_BASE}/api/series/topics`)
                        .then(r => r.json())
                        .then(data => {
                            if (data && Array.isArray(data.topics) && data.topics.length > 0) {
                                vodTopicsCache = data.topics.filter(t => t && t.id !== 'sports_highlights');
                                writeLocalCache(CACHE_KEYS.VOD_TOPICS, vodTopicsCache);
                            }
                        })
                        .catch(() => {});
                }, 3000);
            }

            if (forceTopicId) {
                openSingleSeriesCategory(forceTopicId, '', vodTopicsCache);
                return;
            }

            renderSeriesCategoriesGrid(vodTopicsCache);
        }

        function renderMoviesCategoriesGrid(topicsList) {
            isViewingMoviesTopicsGrid = true;
            renderMoviesTopSourceBar();
            renderSeriesTopSourceBar();
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            quick9SubFilters.style.display = 'none';

            channelsSectionTitle.textContent = 'مكتبة الأفلام الشاملة';
            channelsSectionSub.textContent = 'جميع باقات الأفلام من المصدرين معروضة في صفوف سينمائية مع تشغيل فوري بضغطة واحدة';
            if (globalSmartSearchInput) {
                globalSmartSearchInput.placeholder = 'ابحث عن أي فيلم عربي أو أجنبي أو أكشن أو تركي في كل الباقات...';
            }

            const { navBar, catBar } = ensureBouquetsHelperBars();
            navBar.style.display = 'none';

            const enriched = (topicsList || moviesTopicsCache || [])
                .filter(t => t && t.id !== 'source1_all_movies' && t.id !== 'mtv_cat_vod_all' && t.id !== 'all_movies_combined')
                .map((t, idx) => {
                    const info = classifyMovieTopic(t);
                    info.origIdx = idx;
                    return info;
                })
                .sort((a, b) => {
                    if (a.priority !== b.priority) return a.priority - b.priority;
                    return a.origIdx - b.origIdx;
                });

            catBar.style.display = 'flex';
            const genres = [
                { id: 'all', label: '🌟 كل باقات الأفلام' },
                { id: 'source1', label: '🎬 باقات المصدر 1' },
                { id: 'masstv', label: '🔥 باقات MASSTV' },
                { id: 'arabic', label: '🌍 أفلام عربية' },
                { id: 'foreign', label: '🔥 أجنبية وأكشن' },
                { id: 'turkish_asian', label: '🇹🇷 تركية وآسيوية' },
                { id: 'kids_anime', label: '🎈 أنمي وعائلية' }
            ];
            catBar.innerHTML = '';
            genres.forEach(g => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `bouquet-cat-chip ${currentMoviesGenreFilter === g.id ? 'active' : ''}`;
                btn.textContent = g.label;
                btn.onclick = () => {
                    currentMoviesGenreFilter = g.id;
                    renderMoviesCategoriesGrid(topicsList);
                };
                catBar.appendChild(btn);
            });

            let filtered = enriched;
            if (currentMoviesGenreFilter === 'source1') {
                filtered = enriched.filter(b => b.source === 'source1');
            } else if (currentMoviesGenreFilter === 'masstv') {
                filtered = enriched.filter(b => b.source === 'masstv');
            } else if (currentMoviesGenreFilter !== 'all') {
                filtered = enriched.filter(b => b.cat === currentMoviesGenreFilter);
            }

            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = 'flex';
            channelsGrid.style.flexDirection = 'column';
            channelsGrid.style.gap = '22px';
            channelsGrid.innerHTML = '';

            if (filtered.length === 0) {
                channelsGrid.innerHTML = `<div style="padding: 30px; text-align: center; color: var(--text-muted); font-weight: 700;">لا توجد باقات أفلام مطابقة حالياً.</div>`;
                return;
            }

            const bouquetMap = {};
            const rowsFrag = document.createDocumentFragment();

            filtered.forEach(b => {
                bouquetMap[b.id] = b;
                const sec = document.createElement('section');
                sec.className = 'section-wrap';
                sec.id = `movieBouquetSec_${b.id}`;
                sec.setAttribute('data-movie-topic', b.id);
                sec.setAttribute('data-movie-cat', b.cat);

                const badgeBg = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(14, 165, 233, 0.16)';
                const badgeColor = b.source === 'masstv' ? '#f87171' : '#38bdf8';
                const badgeBorder = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.35)';
                const sourceBadge = b.source === 'masstv' ? 'MASSTV' : 'المصدر 1';
                const rowIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 8h4"/><path d="M3 16h4"/><path d="M17 8h4"/><path d="M17 16h4"/></svg>`;

                sec.innerHTML = `
                    <div class="section-header">
                        <div class="section-title-wrap">
                            <div class="section-icon-badge" style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">${rowIconSvg}</div>
                            <h2 class="section-title">${escapeHtml(b.name)}</h2>
                            <span class="fast-ch-badge" style="margin-right: 6px;">${sourceBadge}</span>
                        </div>
                        <span class="section-more-link" id="movieOpenBouquetBtn_${b.id}">عرض الكل ◂</span>
                    </div>
                    <div class="scroll-row" id="movieBouquetRow_${b.id}">
                        <div style="padding: 24px; color: #94a3b8; font-weight: 800; font-size: 12.5px;">جاري جلب أفلام "${escapeHtml(b.name)}"...</div>
                    </div>
                `;
                rowsFrag.appendChild(sec);
            });

            channelsGrid.appendChild(rowsFrag);

            // Bind "عرض الكل" buttons to open single category grid
            filtered.forEach(b => {
                const openBtn = document.getElementById(`movieOpenBouquetBtn_${b.id}`);
                if (openBtn) {
                    openBtn.onclick = () => openSingleMovieCategory(b.id, b.name, topicsList);
                }
            });

            // Lazy row loader for optimal 60fps performance
            const loadedRows = new Set();
            async function loadMovieBouquetRow(topicId, rowEl) {
                if (!rowEl || loadedRows.has(topicId)) return;
                loadedRows.add(topicId);

                const cacheKey = `shabab_movie_row_${topicId}`;
                const cached = readLocalCache(cacheKey, null);
                if (Array.isArray(cached) && cached.length > 0) {
                    renderHomeBouquetPosterRow(rowEl, cached, bouquetMap[topicId], false, false);
                    setupMovieRowHorizontalPagination(rowEl, topicId, bouquetMap[topicId], cached);
                    return;
                }

                try {
                    const res = await fetch(`${API_BASE}/api/movies/shows?topicId=${encodeURIComponent(topicId)}&page=1`);
                    const data = await res.json();
                    const shows = (data && Array.isArray(data.shows)) ? data.shows : [];
                    if (shows.length > 0) {
                        writeLocalCache(cacheKey, shows);
                        renderHomeBouquetPosterRow(rowEl, shows, bouquetMap[topicId], false, false);
                        setupMovieRowHorizontalPagination(rowEl, topicId, bouquetMap[topicId], shows);
                    } else {
                        rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">لا توجد أفلام في هذه الباقة حالياً.</div>`;
                    }
                } catch (e) {
                    rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">تعذر جلب محتوى الباقة مؤقتاً.</div>`;
                }
            }

            function setupMovieRowHorizontalPagination(rowEl, topicId, bouquetObj, initialShows) {
                if (!rowEl) return;
                let currentPage = 1;
                let isFetchingNext = false;
                let reachedEnd = false;
                const seenKeys = new Set();
                (initialShows || []).forEach(s => {
                    const k = String((s && (s.id || s.name || s.title)) || '').trim();
                    if (k) seenKeys.add(k);
                });

                rowEl.addEventListener('scroll', async () => {
                    if (isFetchingNext || reachedEnd) return;
                    const lastCard = rowEl.lastElementChild;
                    if (!lastCard) return;
                    const rowRect = rowEl.getBoundingClientRect();
                    const lastRect = lastCard.getBoundingClientRect();
                    if (rowRect.left - lastRect.right < 650) {
                        isFetchingNext = true;
                        const nextPage = currentPage + 1;
                        try {
                            const res = await fetch(`${API_BASE}/api/movies/shows?topicId=${encodeURIComponent(topicId)}&page=${nextPage}`);
                            const data = await res.json();
                            const rawShows = (data && Array.isArray(data.shows)) ? data.shows : [];
                            const newShows = [];
                            rawShows.forEach(s => {
                                const k = String((s && (s.id || s.name || s.title)) || '').trim();
                                if (k && !seenKeys.has(k)) {
                                    seenKeys.add(k);
                                    newShows.push(s);
                                }
                            });
                            if (newShows.length > 0) {
                                currentPage = nextPage;
                                renderHomeBouquetPosterRow(rowEl, newShows, bouquetObj, false, true);
                            } else {
                                reachedEnd = true;
                            }
                        } catch (e) {}
                        isFetchingNext = false;
                    }
                }, { passive: true });
            }

            // Load first 5 rows immediately
            filtered.slice(0, 5).forEach(b => {
                const rowEl = document.getElementById(`movieBouquetRow_${b.id}`);
                loadMovieBouquetRow(b.id, rowEl);
            });

            // Lazy load the rest with IntersectionObserver
            if ('IntersectionObserver' in window && filtered.length > 5) {
                const rowObserver = new IntersectionObserver((entries, obs) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            const rowEl = entry.target;
                            const tId = rowEl.getAttribute('data-topic-id');
                            obs.unobserve(rowEl);
                            loadMovieBouquetRow(tId, rowEl);
                        }
                    });
                }, { rootMargin: '450px 0px' });

                filtered.slice(5).forEach(b => {
                    const rowEl = document.getElementById(`movieBouquetRow_${b.id}`);
                    if (rowEl) {
                        rowEl.setAttribute('data-topic-id', b.id);
                        rowObserver.observe(rowEl);
                    }
                });
            } else {
                filtered.slice(5).forEach(b => {
                    const rowEl = document.getElementById(`movieBouquetRow_${b.id}`);
                    loadMovieBouquetRow(b.id, rowEl);
                });
            }
        }

        function openSingleMovieCategory(topicId, topicName, topicsList) {
            isViewingMoviesTopicsGrid = false;
            currentMovieTopicId = topicId;
            currentMoviePage = 1;

            const allTopics = (topicsList || moviesTopicsCache || []).filter(t => t && t.id !== 'source1_all_movies' && t.id !== 'mtv_cat_vod_all');
            const found = allTopics.find(t => String(t.id) === String(topicId));
            const cleanTitle = topicName || (found ? classifyMovieTopic(found).name : 'قائمة الأفلام');

            channelsSectionTitle.textContent = cleanTitle;
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';

            const { navBar, catBar } = ensureBouquetsHelperBars();
            catBar.style.display = 'none';
            navBar.style.display = 'flex';

            const optionsHtml = allTopics
                .map(t => {
                    const cName = classifyMovieTopic(t).name;
                    const sel = String(t.id) === String(topicId) ? 'selected' : '';
                    return `<option value="${escapeHtml(String(t.id))}" ${sel}>${escapeHtml(cName)}</option>`;
                })
                .join('');

            navBar.innerHTML = `
                <button type="button" class="back-to-bouquets-btn" id="backToMovieCategoriesBtn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                    <span>العودة لصفوف الأفلام ◂</span>
                </button>
                <div style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end;min-width:160px;">
                    <span style="font-size:11px;font-weight:800;color:var(--text-muted);white-space:nowrap;">انتقال لقسم:</span>
                    <select id="quickMovieCatJumpSelect" class="quality-select" style="max-width:210px;width:100%;height:34px;font-size:11.5px;padding:0 10px;">
                        ${optionsHtml}
                    </select>
                </div>
            `;

            const backBtn = document.getElementById('backToMovieCategoriesBtn');
            if (backBtn) {
                backBtn.onclick = () => {
                    renderMoviesCategoriesGrid(allTopics);
                };
            }

            const jumpSelect = document.getElementById('quickMovieCatJumpSelect');
            if (jumpSelect) {
                jumpSelect.onchange = (e) => {
                    const nextId = e.target.value;
                    const nextObj = allTopics.find(t => String(t.id) === String(nextId));
                    const nextName = nextObj ? classifyMovieTopic(nextObj).name : '';
                    openSingleMovieCategory(nextId, nextName, allTopics);
                };
            }

            fetchVodShowsByTopic(topicId, 1, false, 'all', false);
        }

        async function loadMoviesLibrary(forceTopicId) {
            channelsSectionTitle.textContent = 'قسم الأفلام الشامل';
            channelsSectionSub.textContent = 'جميع الأفلام العربية والأجنبية والتركية والآسيوية مسحوبة من المصدرين مع تشغيل فوري بضغطة واحدة';
            quick9SubFilters.style.display = 'none';
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            const matchTopBar = document.getElementById('matchesTopTabsBar');
            if (matchTopBar) matchTopBar.style.display = 'none';
            const hlBar = document.getElementById('highlightLeagueSubBar');
            if (hlBar) hlBar.style.display = 'none';
            const masstvBar = document.getElementById('masstvTopTabsBar');
            if (masstvBar) masstvBar.style.display = 'none';
            renderMoviesTopSourceBar();
            renderSeriesTopSourceBar();

            if (!moviesTopicsCache || moviesTopicsCache.length === 0) {
                const cachedMovieTopics = readLocalCache(CACHE_KEYS.MOVIE_TOPICS, []);
                if (Array.isArray(cachedMovieTopics) && cachedMovieTopics.length > 0) {
                    moviesTopicsCache = cachedMovieTopics;
                }
            }

            if (!moviesTopicsCache || moviesTopicsCache.length === 0) {
                renderGridLoading('جاري جلب أقسام الأفلام...', 'movies');
                try {
                    const res = await fetch(`${API_BASE}/api/movies/topics`);
                    const data = await res.json();
                    moviesTopicsCache = (data && data.topics) ? data.topics : [];
                    if (moviesTopicsCache.length > 0) {
                        writeLocalCache(CACHE_KEYS.MOVIE_TOPICS, moviesTopicsCache);
                    }
                } catch (err) {
                    moviesTopicsCache = [];
                }
            } else {
                setTimeout(() => {
                    fetch(`${API_BASE}/api/movies/topics`)
                        .then(r => r.json())
                        .then(data => {
                            if (data && Array.isArray(data.topics) && data.topics.length > 0) {
                                moviesTopicsCache = data.topics;
                                writeLocalCache(CACHE_KEYS.MOVIE_TOPICS, moviesTopicsCache);
                            }
                        })
                        .catch(() => {});
                }, 3000);
            }

            if (forceTopicId) {
                openSingleMovieCategory(forceTopicId, '', moviesTopicsCache);
                return;
            }

            renderMoviesCategoriesGrid(moviesTopicsCache);
        }

        function renderHighlightLeagueSubFilters(topicId) {
            let subBar = document.getElementById('highlightLeagueSubBar');
            if (topicId !== 'sports_highlights') {
                if (subBar) subBar.style.display = 'none';
                return;
            }
            if (!subBar) {
                subBar = document.createElement('div');
                subBar.id = 'highlightLeagueSubBar';
                subBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:6px 0 10px;padding:6px 8px;background:rgba(11,18,34,0.85);border:1px solid rgba(56,189,248,0.22);border-radius:12px;';
                channelsGrid.parentNode.insertBefore(subBar, channelsGrid);
            }
            subBar.style.display = 'flex';
            const leagues = [
                { id: 'all', label: '🌟 جميع الملخصات (700+)' },
                { id: 'premier_league', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 الدوري الإنجليزي' },
                { id: 'laliga', label: '🇪🇸 الدوري الإسباني' },
                { id: 'champions', label: '🏆 أبطال أوروبا والدوري الأوروبي' },
                { id: 'serie_a', label: '🇮🇹 الدوري الإيطالي' },
                { id: 'arabic', label: '🇸🇦 البطولات العربية وآسيا وأفريقيا' },
            ];

            subBar.innerHTML = `
                <div style="display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;max-width:100%;padding-bottom:2px;">
                    ${leagues.map(l => `
                        <button type="button" data-hl-league="${l.id}" style="padding:6px 12px;border-radius:9px;font-size:11.5px;font-weight:800;white-space:nowrap;cursor:pointer;border:1px solid ${currentHighlightLeague === l.id ? '#38bdf8' : 'rgba(148,163,184,0.2)'};background:${currentHighlightLeague === l.id ? 'linear-gradient(135deg,#0284c7,#2563eb)' : 'rgba(15,23,42,0.9)'};color:${currentHighlightLeague === l.id ? '#fff' : '#cbd5e1'};">
                            ${l.label}
                        </button>
                    `).join('')}
                </div>
                <button type="button" id="refreshHighlightsLiveBtn" style="padding:6px 12px;border-radius:9px;font-size:11.5px;font-weight:800;white-space:nowrap;cursor:pointer;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.16);color:#34d399;display:inline-flex;align-items:center;gap:5px;">
                    🔄 تحديث الملخصات الآن
                </button>
            `;

            subBar.querySelectorAll('[data-hl-league]').forEach(btn => {
                btn.onclick = function() {
                    currentHighlightLeague = btn.getAttribute('data-hl-league') || 'all';
                    renderHighlightLeagueSubFilters('sports_highlights');
                    fetchVodShowsByTopic('sports_highlights', 1, false, currentHighlightLeague, false);
                };
            });

            const refBtn = document.getElementById('refreshHighlightsLiveBtn');
            if (refBtn) {
                refBtn.onclick = function() {
                    refBtn.textContent = '⏳ جاري تحديث الملخصات...';
                    fetchVodShowsByTopic('sports_highlights', 1, false, currentHighlightLeague, true);
                };
            }
        }

        async function fetchVodShowsByTopic(topicId, page, append, leagueFilter, forceRefresh) {
            const activeLeague = leagueFilter || currentHighlightLeague || 'all';
            renderHighlightLeagueSubFilters(topicId);

            const vodCacheKey = `${CACHE_KEYS.VOD_SHOWS_PREFIX}${topicId}_${activeLeague}_p${page}`;
            const cachedShows = (!append && !forceRefresh)
                ? readLocalCache(vodCacheKey, null)
                : null;
            const hasCached = Boolean(!append && !forceRefresh && cachedShows && Array.isArray(cachedShows) && cachedShows.length > 0);

            if (hasCached) {
                currentVodShowsList = cachedShows;
                renderVodShowsGrid(currentVodShowsList, topicId !== 'sports_highlights' && cachedShows.length >= 20);
            } else if (!append) {
                renderGridLoading(topicId === 'sports_highlights' ? 'جاري جلب أحدث ملخصات وأهداف المباريات HD...' : 'جاري تحميل الأفلام والمسلسلات...');
            }

            try {
                const endpointPath = (currentMode === 'movies')
                    ? '/api/movies/shows'
                    : (topicId === 'sports_highlights' ? '/api/vod/shows' : '/api/series/shows');
                let url = `${API_BASE}${endpointPath}?topicId=${encodeURIComponent(topicId)}&page=${page}`;
                if (topicId === 'sports_highlights' && activeLeague !== 'all') {
                    url += `&league=${encodeURIComponent(activeLeague)}`;
                }
                if (forceRefresh) {
                    url += `&refresh=1`;
                }
                const res = await fetch(url);
                const data = await res.json();
                const shows = (data && data.shows) ? data.shows : [];
                if (!append && shows.length > 0) {
                    writeLocalCache(vodCacheKey, shows);
                }
                if (append) {
                    currentVodShowsList = currentVodShowsList.concat(shows);
                } else {
                    currentVodShowsList = shows;
                }
                if ((currentMode === 'vod' || currentMode === 'movies' || currentMode === 'matches') && (append || forceRefresh || !hasCached || shows.length !== cachedShows.length)) {
                    renderVodShowsGrid(currentVodShowsList, topicId !== 'sports_highlights' && shows.length >= 16);
                }
                const refBtn = document.getElementById('refreshHighlightsLiveBtn');
                if (refBtn) refBtn.textContent = '🔄 تحديث الملخصات الآن';
            } catch (err) {
                if (!append && !hasCached) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر جلب العروض حالياً.</div>`;
                }
            }
        }

        function renderVodShowsGrid(shows, hasMore) {
            const isHighlightsGrid = (
                (currentMode === 'matches' && currentMatchesSubTab === 'highlights') ||
                currentVodTopicId === 'sports_highlights' ||
                (shows && shows[0] && String(shows[0].id || '').indexOf('hl_') === 0)
            );
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.innerHTML = '';
            vodPaginationWrap.style.display = hasMore ? 'flex' : 'none';

            if (!shows || shows.length === 0) {
                channelsGrid.classList.remove('vod-poster-grid');
                channelsGrid.style.gridTemplateColumns = '';
                channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: var(--text-muted);">لا توجد عروض مطابقة.</div>`;
                return;
            }

            // Dedup by id to prevent any duplicate cards
            const seenIds = new Set();
            const uniqueShows = [];
            shows.forEach(s => {
                if (s && s.id && !seenIds.has(s.id)) {
                    seenIds.add(s.id);
                    uniqueShows.push(s);
                }
            });

            if (isHighlightsGrid) {
                // YouTube-style widescreen 16:9 layout!
                channelsGrid.classList.remove('vod-poster-grid');
                channelsGrid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(260px, 1fr))';
                channelsGrid.style.gap = '14px';

                const frag = document.createDocumentFragment();
                uniqueShows.forEach((show, idx) => {
                    const posterInfo = resolveMediaLogo(show.image, 'img/c4.jpg', 480);
                    const card = document.createElement('div');
                    card.className = 'yt-highlight-card';
                    card.style.cssText = 'background:var(--card-bg);border:1px solid var(--card-border);border-radius:14px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:transform 0.2s, border-color 0.2s;box-shadow:var(--shadow-card);';

                    const durBadge = show.badge || '08:30';
                    const timeLabel = show.publishedLabel || 'حديثاً';
                    const tournamentLabel = show.tournament || 'بطولات كرة القدم';
                    const isPriorityPoster = idx < 8;

                    card.innerHTML = `
                        <div style="position:relative;width:100%;aspect-ratio:16/9;background:#050a14;overflow:hidden;">
                            <img ${isPriorityPoster ? `src="${escapeHtml(posterInfo.primary)}" fetchpriority="high" loading="eager"` : `src="${BLANK_IMG}" data-lazy-src="${escapeHtml(posterInfo.primary)}"`} data-backup-src="${escapeHtml(posterInfo.backup)}" data-local-src="${escapeHtml(posterInfo.local)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block;" alt="${escapeHtml(show.name)}" decoding="async" onerror="window._handleLogoErr(this);">
                            <span style="position:absolute;bottom:8px;left:8px;background:rgba(0,0,0,0.86);color:#ffffff;font-family:monospace;font-size:11.5px;font-weight:800;padding:2px 6px;border-radius:5px;letter-spacing:0.4px;">
                                ${escapeHtml(durBadge)}
                            </span>
                            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.18);">
                                <div style="width:42px;height:42px;border-radius:50%;background:rgba(220,38,38,0.92);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,0.5);">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                                </div>
                            </div>
                        </div>
                        <div style="padding:10px 12px 12px;display:flex;gap:10px;align-items:flex-start;">
                            <div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#0284c7,#1e3a8a);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;flex-shrink:0;margin-top:2px;">
                                ⚽
                            </div>
                            <div style="flex:1;min-width:0;">
                                <h3 style="margin:0 0 5px;font-size:13.5px;font-weight:800;line-height:1.45;color:var(--text-main);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                                    ${escapeHtml(show.name)}
                                </h3>
                                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);font-weight:700;">
                                    <span style="color:#38bdf8;">${escapeHtml(tournamentLabel)}</span>
                                    <span>•</span>
                                    <span style="${String(timeLabel).indexOf('🔥') !== -1 ? 'color:#f43f5e;font-weight:800;' : ''}">${escapeHtml(timeLabel)}</span>
                                </div>
                            </div>
                        </div>
                    `;

                    card.addEventListener('click', () => {
                        openVodShowOrPlayMovie(show, false);
                    });

                    frag.appendChild(card);
                });
                channelsGrid.appendChild(frag);
                observeLazyImages(channelsGrid);
                return;
            }

            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            channelsGrid.classList.add('vod-poster-grid');

            const frag = document.createDocumentFragment();

            // Inject Auto-Scrolling Cinema Marquee Row at the top of the section (Desktop / Large Screens only)
            const isDesktopScreen = typeof window.isMobileOrTouchDevice === 'function' ? !window.isMobileOrTouchDevice() : (window.innerWidth > 1024);
            if (isDesktopScreen && uniqueShows.length >= 4) {
                const marqueeBanner = document.createElement('div');
                marqueeBanner.className = 'sami-cinema-marquee-banner';
                marqueeBanner.innerHTML = `
                    <div class="sami-cinema-marquee-header">
                        <div class="sami-cinema-marquee-title-wrap">
                            <span class="sami-cinema-marquee-badge">🎞️ شريط سينمائي متحرك</span>
                            <span style="font-size:13px;font-weight:900;color:#f8fafc;">العروض المميزة في هذا القسم</span>
                        </div>
                        <span class="sami-cinema-marquee-hint">مرر إصبعك أو الماوس للتوقف وتكبير البوستر ✨</span>
                    </div>
                    <div class="scroll-row sami-auto-gliding" id="samiTopCategoryMarqueeRow"></div>
                `;
                const marqueeRowEl = marqueeBanner.querySelector('#samiTopCategoryMarqueeRow');
                if (marqueeRowEl) {
                    const marqueeShows = uniqueShows.slice(0, 18);
                    // Duplicate list if short so the auto-marquee has plenty of runway
                    const loopList = marqueeShows.length < 10 ? marqueeShows.concat(marqueeShows) : marqueeShows;
                    loopList.forEach((mItem) => {
                        const mTitle = String(mItem.name || mItem.title || 'عرض سينمائي').trim();
                        const mPoster = resolveMediaLogo(mItem.image || mItem.poster || '', 'img/c4.jpg', 280);
                        const mCard = document.createElement('div');
                        mCard.className = 'cinema-poster-card';
                        mCard.title = mTitle;
                        mCard.innerHTML = `
                            <img alt="${escapeHtml(mTitle)}" class="cinema-poster-img" src="${escapeHtml(mPoster.primary)}" data-backup-src="${escapeHtml(mPoster.backup)}" referrerpolicy="no-referrer" loading="eager" onerror="window._handleLogoErr(this);">
                            <div class="cinema-poster-live-caption">${escapeHtml(mTitle)}</div>
                        `;
                        mCard.onclick = () => {
                            openVodShowOrPlayMovie(mItem, false);
                        };
                        marqueeRowEl.appendChild(mCard);
                    });
                    if (typeof window.registerAutoScrollingCinemaRow === 'function') {
                        window.registerAutoScrollingCinemaRow(marqueeRowEl);
                    }
                }
                frag.appendChild(marqueeBanner);
            }

            uniqueShows.forEach((show, idx) => {
                const posterInfo = resolveMediaLogo(show.image, 'img/c4.jpg', 280);
                const card = document.createElement('div');
                card.className = 'vod-poster-card';

                const titleStr = show.name || 'عرض سينمائي';
                const seed = (titleStr + String(show.id || '')).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
                const ratingVal = show.rating || (7.8 + ((seed % 17) / 10)).toFixed(1);
                const isSeries = (currentMode !== 'movies') && !show.isMovie && /مسلسل|الموسم|موسم|حلقة|series|season/i.test(titleStr);
                const qualityText = show.badge || ((seed % 3 === 0) ? '4K' : (seed % 2 === 0 ? 'FHD' : 'HD'));
                const typeBadge = show.categoryName || (isSeries ? 'مسلسل' : 'فيلم سينمائي');
                const isPriorityPoster = idx < 12;

                card.innerHTML = `
                    <img ${isPriorityPoster ? `src="${escapeHtml(posterInfo.primary)}" fetchpriority="high" loading="eager"` : `src="${BLANK_IMG}" data-lazy-src="${escapeHtml(posterInfo.primary)}"`} data-backup-src="${escapeHtml(posterInfo.backup)}" data-local-src="${escapeHtml(posterInfo.local)}" referrerpolicy="no-referrer" class="vod-poster-img" alt="${escapeHtml(show.name)}" decoding="async" onerror="window._handleLogoErr(this);">
                    
                    <div class="vod-top-badges">
                        <span class="vod-badge-quality">${escapeHtml(qualityText)}</span>
                        <span class="vod-badge-rating">⭐ ${escapeHtml(String(ratingVal))}</span>
                    </div>

                    <div class="vod-hover-play-btn">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                    </div>

                    <div class="vod-poster-overlay">
                        <h3 class="vod-poster-title" title="${escapeHtml(show.name)}">${escapeHtml(show.name)}</h3>
                        <div class="vod-poster-footer">
                            <span style="max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(typeBadge)}</span>
                            <span class="vod-watch-pill">مشاهدة ▶</span>
                        </div>
                    </div>
                `;

                card.addEventListener('click', () => {
                    document.querySelectorAll('#channelsGrid .vod-poster-card').forEach(c => c.classList.remove('active'));
                    card.classList.add('active');
                    openVodShowOrPlayMovie(show, false);
                });

                frag.appendChild(card);
            });
            channelsGrid.appendChild(frag);
            observeLazyImages(channelsGrid);
        }

        function restorePreviousVodOrMoviesView() {
            if (currentMode === 'movies') {
                if (isViewingMoviesTopicsGrid || !currentVodShowsList || currentVodShowsList.length === 0) {
                    if (!moviesTopicsCache || moviesTopicsCache.length === 0) {
                        loadMoviesLibrary();
                    } else {
                        renderMoviesCategoriesGrid(moviesTopicsCache);
                    }
                } else {
                    renderVodShowsGrid(currentVodShowsList, currentVodShowsList.length >= 20);
                }
            } else if (currentMode === 'vod') {
                if (isViewingSeriesTopicsGrid || !currentVodShowsList || currentVodShowsList.length === 0) {
                    if (!vodTopicsCache || vodTopicsCache.length === 0) {
                        loadVodLibrary();
                    } else {
                        renderSeriesCategoriesGrid(vodTopicsCache);
                    }
                } else {
                    renderVodShowsGrid(currentVodShowsList, currentVodShowsList.length >= 20);
                }
            } else {
                renderVodShowsGrid(currentVodShowsList, currentVodShowsList.length >= 20);
            }
        }

        // Open VOD Show: Check `/api/vod/episodes?showId=${show.id}`; if single stream/movie play immediately, else show episodes
        async function openVodShowOrPlayMovie(show, openDownloadAfter) {
            if (!show || !show.id) return;
            primeVideoPlayerOnUserTap(false);
            if (typeof window.recordContinueWatchingItem === 'function') {
                const isMovieFlag = Boolean(show.isMovie) || String(show.id).indexOf('mtv_movie_') === 0;
                window.recordContinueWatchingItem({
                    key: `vod_${show.id}`,
                    id: String(show.id),
                    name: String(show.name || show.title || 'عرض سينمائي'),
                    image: String(show.image || show.poster || 'img/c4.jpg'),
                    itemType: isMovieFlag ? 'movie' : 'series',
                    progressPct: show._savedProgressPct || 18,
                    resumeTimeSec: show._savedResumeTimeSec || 0,
                    payload: Object.assign({}, show, { isMovie: isMovieFlag })
                });
            }
            if (String(show.id).indexOf('mtv_movie_') === 0 || String(show.id).indexOf('hl_') === 0) {
                restorePreviousVodOrMoviesView();
                await playVodItem(show.id, show.name, false, openDownloadAfter, show);
                return;
            }
            renderEpisodesSkeleton(6, `جاري تجهيز "${show.name}"...`);
            vodPaginationWrap.style.display = 'none';

            try {
                const res = await fetch(`${API_BASE}/api/vod/episodes?showId=${encodeURIComponent(show.id)}`);
                const data = await res.json();
                const episodes = (data && data.episodes) ? data.episodes : [];

                // If it's a movie (0 episodes, or 1 episode named 'stream'), resolve & play directly!
                if (episodes.length === 0 || (episodes.length === 1 && (episodes[0].name === 'stream' || episodes[0].id === show.id))) {
                    const targetItem = episodes[0] || show || { id: show.id, name: show.name };
                    restorePreviousVodOrMoviesView();
                    await playVodItem(targetItem.id, show.name, false, openDownloadAfter, targetItem);
                    return;
                }

                // Otherwise render series episodes list with rich UX (hide top bouquet bars so episodes are open and uncluttered)
                const { navBar, catBar } = ensureBouquetsHelperBars();
                if (navBar) navBar.style.display = 'none';
                if (catBar) catBar.style.display = 'none';
                channelsGrid.classList.remove('vod-poster-grid');
                channelsGrid.style.display = 'block';
                channelsGrid.style.flexDirection = '';
                channelsGrid.style.gridTemplateColumns = '';
                channelsGrid.style.gap = '';
                channelsGrid.innerHTML = '';

                // Outer Wrapper
                const epWrapper = document.createElement('div');
                epWrapper.className = 'episodes-wrapper';

                // Detect Seasons
                function parseEpSeason(name) {
                    if (!name) return null;
                    const m = name.match(/(?:الموسم|موسم|season|s)\s*[:#-]?\s*(\d+)/i);
                    if (m && m[1]) return parseInt(m[1], 10);
                    if (/(?:الموسم\s*الأول|موسم\s*أول)/i.test(name)) return 1;
                    if (/(?:الموسم\s*الثاني|موسم\s*ثاني)/i.test(name)) return 2;
                    if (/(?:الموسم\s*الثالث|موسم\s*ثالث)/i.test(name)) return 3;
                    if (/(?:الموسم\s*الرابع|موسم\s*رابع)/i.test(name)) return 4;
                    if (/(?:الموسم\s*الخامس|موسم\s*خامس)/i.test(name)) return 5;
                    return null;
                }

                function parseEpNum(name, fallbackIdx) {
                    if (!name) return String(fallbackIdx + 1);
                    const m = name.match(/(?:الحلقة|حلقة|episode|ep|e)\s*[:#-]?\s*(\d+)/i);
                    if (m && m[1]) return m[1];
                    const numMatch = name.match(/\b(\d+)\b/);
                    if (numMatch && numMatch[1]) return numMatch[1];
                    return String(fallbackIdx + 1);
                }

                const seasonsSet = new Set();
                episodes.forEach(ep => {
                    const s = parseEpSeason(ep.name);
                    if (s !== null) seasonsSet.add(s);
                });
                const seasonsList = Array.from(seasonsSet).sort((a, b) => a - b);
                const hasMultipleSeasons = seasonsList.length > 1;

                // Sticky Header with View Toggle (قائمة رحبة أو شبكة مربعات)
                const stickyHeader = document.createElement('div');
                stickyHeader.className = 'episodes-sticky-header';
                stickyHeader.innerHTML = `
                    <div class="ep-header-title">
                        <span>📺 حلقات: ${escapeHtml(show.name)}</span>
                        <span id="epTotalCountBadge" style="font-size: 12px; color: var(--text-muted); font-weight: 800;">(${episodes.length} حلقة)</span>
                    </div>
                    <div class="episodes-header-left">
                        <div class="ep-view-toggle" id="epViewToggleGroup" title="طريقة عرض الحلقات">
                            <button type="button" class="ep-view-btn active" id="epViewListBtn" title="عرض قائمة رحبة">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                                <span>قائمة</span>
                            </button>
                            <button type="button" class="ep-view-btn" id="epViewGridBtn" title="عرض شبكة كروت">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                                <span>شبكة</span>
                            </button>
                        </div>
                        ${hasMultipleSeasons ? `
                        <select class="ep-season-select" id="epSeasonFilter" aria-label="اختر الموسم">
                            <option value="all">جميع المواسم (${episodes.length})</option>
                            ${seasonsList.map(s => `<option value="${s}">الموسم ${s}</option>`).join('')}
                        </select>
                        ` : ''}
                        <button class="ep-back-btn" id="backToVodShowsBtn" type="button" title="العودة لقائمة المسلسلات">
                            <svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>
                            <span>العودة للمسلسلات ◂</span>
                        </button>
                    </div>
                `;
                epWrapper.appendChild(stickyHeader);

                // Back button handler
                const backBtn = stickyHeader.querySelector('#backToVodShowsBtn');
                if (backBtn) {
                    backBtn.addEventListener('click', () => {
                        restorePreviousVodOrMoviesView();
                    });
                }

                // Independent Scrollable Episode List Container
                const scrollContainer = document.createElement('div');
                scrollContainer.className = 'episodes-scroll-container';
                scrollContainer.id = 'episodesScrollList';
                epWrapper.appendChild(scrollContainer);
                channelsGrid.appendChild(epWrapper);

                // View Toggle Handler
                const listBtn = stickyHeader.querySelector('#epViewListBtn');
                const gridBtn = stickyHeader.querySelector('#epViewGridBtn');
                if (listBtn && gridBtn) {
                    listBtn.addEventListener('click', () => {
                        listBtn.classList.add('active');
                        gridBtn.classList.remove('active');
                        scrollContainer.classList.remove('is-grid-mode');
                    });
                    gridBtn.addEventListener('click', () => {
                        gridBtn.classList.add('active');
                        listBtn.classList.remove('active');
                        scrollContainer.classList.add('is-grid-mode');
                    });
                }

                const epPosterInfo = resolveMediaLogo(show.image, 'img/c4.jpg');
                const initialEpisodeToPlay = episodes[0] || null;

                function formatCleanEpisodeTitle(rawName, epNum, showTitle) {
                    if (!rawName || rawName === 'stream') return `الحلقة ${epNum}`;
                    let cleaned = String(rawName).trim();
                    if (showTitle) {
                        const escapedShow = showTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        cleaned = cleaned.replace(new RegExp(`^${escapedShow}\\s*[-:•]?\\s*`, 'i'), '');
                        cleaned = cleaned.replace(new RegExp(`\\s*[-:•]?\\s*${escapedShow}$`, 'i'), '');
                    }
                    cleaned = cleaned.trim();
                    if (!cleaned || cleaned === 'stream' || cleaned === showTitle) {
                        return `الحلقة ${epNum}`;
                    }
                    return cleaned;
                }

                function renderEpisodesSubset(listToRender) {
                    scrollContainer.innerHTML = '';
                    const countBadge = document.getElementById('epTotalCountBadge');
                    if (countBadge) {
                        countBadge.textContent = `(${listToRender.length} حلقة)`;
                    }

                    listToRender.forEach((ep, idx) => {
                        const epCard = document.createElement('div');
                        epCard.className = 'episode-card';
                        epCard.dataset.epId = String(ep.id);

                        const epNum = parseEpNum(ep.name, idx);
                        const cleanTitle = formatCleanEpisodeTitle(ep.name, epNum, show.name);
                        const isCurrentActive = (currentPlayingItem && String(currentPlayingItem.id) === String(ep.id)) ||
                            (!currentPlayingItem && initialEpisodeToPlay && String(initialEpisodeToPlay.id) === String(ep.id));
                        if (isCurrentActive) {
                            epCard.classList.add('active');
                        }

                        epCard.innerHTML = `
                            <div class="ep-num-badge" title="رقم الحلقة">${escapeHtml(epNum)}</div>
                            <div class="ep-thumb-wrap">
                                <img src="${escapeHtml(epPosterInfo.primary)}" data-backup-src="${escapeHtml(epPosterInfo.backup)}" data-local-src="${escapeHtml(epPosterInfo.local)}" referrerpolicy="no-referrer" class="ep-thumb-img" alt="${escapeHtml(cleanTitle)}" loading="lazy" decoding="async" onerror="window._handleLogoErr(this);">
                            </div>
                            <div class="ep-info-wrap">
                                <div class="ep-title-text" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div>
                                <div class="ep-sub-text">
                                    <span>📺 الحلقة ${escapeHtml(epNum)}</span>
                                    <span>•</span>
                                    <span style="color:#38bdf8;">بث فائق السرعة HD</span>
                                </div>
                            </div>
                            <div class="ep-action-wrap">
                                ${isCurrentActive ? `
                                <div class="ep-playing-pill">
                                    <div class="ep-equalizer-bars"><span></span><span></span><span></span><span></span></div>
                                    <span>جارٍ التشغيل</span>
                                </div>
                                ` : `
                                <div class="ep-play-cta">
                                    <span>تشغيل ▶</span>
                                </div>
                                `}
                            </div>
                        `;

                        epCard.addEventListener('click', () => {
                            // Deactivate other cards
                            scrollContainer.querySelectorAll('.episode-card').forEach(c => {
                                c.classList.remove('active');
                                const actWrap = c.querySelector('.ep-action-wrap');
                                if (actWrap) {
                                    actWrap.innerHTML = '<div class="ep-play-cta"><span>تشغيل ▶</span></div>';
                                }
                            });

                            // Activate this card
                            epCard.classList.add('active');
                            const currentActWrap = epCard.querySelector('.ep-action-wrap');
                            if (currentActWrap) {
                                currentActWrap.innerHTML = `
                                    <div class="ep-playing-pill">
                                        <div class="ep-equalizer-bars"><span></span><span></span><span></span><span></span></div>
                                        <span>جارٍ التشغيل</span>
                                    </div>
                                `;
                            }

                            writeLocalCache('shabab_last_watched_series', {
                                show: { id: show.id, name: show.name, image: show.image || '' },
                                epId: ep.id,
                                epTitle: cleanTitle
                            });
                            playVodItem(ep.id, `${show.name} - ${cleanTitle}`, true, false, ep);
                        });

                        scrollContainer.appendChild(epCard);
                    });
                }

                // Auto-start first episode in player when opening a series so the top player plays immediately
                if (initialEpisodeToPlay) {
                    const firstEpNum = parseEpNum(initialEpisodeToPlay.name, 0);
                    const firstEpTitle = (initialEpisodeToPlay.name && initialEpisodeToPlay.name !== 'stream') ? initialEpisodeToPlay.name : `الحلقة ${firstEpNum}`;
                    writeLocalCache('shabab_last_watched_series', {
                        show: { id: show.id, name: show.name, image: show.image || '' },
                        epId: initialEpisodeToPlay.id,
                        epTitle: firstEpTitle
                    });
                    playVodItem(initialEpisodeToPlay.id, `${show.name} - ${firstEpTitle}`, true, Boolean(openDownloadAfter), initialEpisodeToPlay);
                }

                // Initial render of all episodes
                renderEpisodesSubset(episodes);

                // Season Dropdown Filter Event
                if (hasMultipleSeasons) {
                    const seasonFilter = stickyHeader.querySelector('#epSeasonFilter');
                    if (seasonFilter) {
                        seasonFilter.addEventListener('change', (e) => {
                            const val = e.target.value;
                            if (val === 'all') {
                                renderEpisodesSubset(episodes);
                            } else {
                                const targetSeason = parseInt(val, 10);
                                const filtered = episodes.filter(ep => parseEpSeason(ep.name) === targetSeason);
                                renderEpisodesSubset(filtered.length ? filtered : episodes);
                            }
                        });
                    }
                }
            } catch (err) {
                // Fallback: attempt direct movie/series resolution
                restorePreviousVodOrMoviesView();
                playVodItem(show.id, show.name, false, openDownloadAfter, show);
            }
        }

        // Play VOD Movie or Episode: POST `${API_BASE}/api/vod/resolve` (with instant fallback to FALLBACK_API_BASE for 100% direct HLS)
        async function playVodItem(itemId, displayTitle, isEpisode, openDownloadAfter, itemMeta) {
            primeVideoPlayerOnUserTap(true);
            clearIframePlayer();
            currentPlayingItem = {
                type: 'vod',
                id: itemId,
                name: displayTitle,
                isEpisode: Boolean(isEpisode),
                sources: [],
                options: [],
                activeSourceIdx: 0,
                rawUrl: '',
                primaryUrl: '',
                iframeUrl: '',
                downloadPageUrl: '',
                directDownloadUrl: ''
            };

            if (typeof setPlayerModeToVOD === 'function') setPlayerModeToVOD(true);

            document.getElementById('activeChannelTitle').textContent = displayTitle;
            document.getElementById('activeStreamLabel').innerHTML = isEpisode
                ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:4px;"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>حلقة مسلسل'
                : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:4px;"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 8h4"/><path d="M3 16h4"/><path d="M17 8h4"/><path d="M17 16h4"/></svg>فيلم سينمائي';
            errorOverlay.classList.add('hidden');
            bufferingOverlay.classList.remove('hidden');
            document.getElementById('playerStatusText').textContent = 'جاري جلب سيرفرات المشاهدة...';

            if (openDownloadAfter) {
                openVodDownloadModal(currentPlayingItem, true);
            }

            // Zero-Delay Fast Start: If itemMeta already contains pre-built MASSTV stream URLs, start playback in 0ms!
            if (itemMeta && (itemMeta.backupRemuxUrl || itemMeta.proxiedStreamUrl)) {
                const isMkv = (itemMeta.containerExtension || itemMeta.ext || '').toLowerCase() === 'mkv' || String(itemId).indexOf('_mkv') !== -1;
                const remuxUrl = itemMeta.backupRemuxUrl || itemMeta.remuxStreamUrl;
                const directUrl = itemMeta.proxiedStreamUrl || itemMeta.directStreamUrl || itemMeta.streamUrl;
                const fastPrimary = isMkv ? remuxUrl : directUrl;
                const fastRaw = isMkv ? directUrl : remuxUrl;
                currentPlayingItem.primaryUrl = fastPrimary;
                currentPlayingItem.rawUrl = fastRaw;
                currentPlayingItem.mediaType = 'mp4';
                const initialSources = [
                    {
                        index: 0,
                        optionIndex: 0,
                        label: isMkv ? 'سيرفر 1 - تشغيل متوافق وفوري للمتصفح (MP4 Full HD)' : 'سيرفر 1 - تشغيل فوري مباشر',
                        url: fastPrimary,
                        rawUrl: fastRaw,
                        latencyMs: 15
                    },
                    {
                        index: 1,
                        optionIndex: 1,
                        label: isMkv ? 'سيرفر 2 - بث خام MKV (لتطبيقات VLC / MX Player)' : 'سيرفر 2 - متوافق شامل (MP4 Remux)',
                        url: fastRaw,
                        rawUrl: fastPrimary,
                        latencyMs: 35
                    }
                ];
                currentPlayingItem.sources = initialSources;
                currentPlayingItem.options = initialSources;
                currentPlayingItem.directDownloadUrl = (directUrl || fastPrimary) + '&download=1';
                renderServerSourcesUI({ sources: initialSources, options: initialSources }, 0);
                loadStreamUrl(fastPrimary, fastRaw);
                return;
            }

            let data = null;
            let primaryBackupData = null;
            let primaryHttpStatus = 0;
            let activeBase = API_BASE;

            // Attempt 1: Primary Server (API_BASE)
            try {
                const res = await fetch(`${API_BASE}/api/vod/resolve`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: itemId, episodeId: itemId, isEpisode: Boolean(isEpisode), title: displayTitle })
                });
                primaryHttpStatus = res.status;
                if (res.ok) {
                    const primaryData = await res.json();
                    if (primaryData && (primaryData.proxiedStreamUrl || (primaryData.mediaType !== 'iframe' && primaryData.streamUrl))) {
                        data = primaryData;
                        activeBase = API_BASE;
                    } else if (primaryData) {
                        primaryBackupData = primaryData;
                    }
                }
            } catch (err) {}

            // Attempt 2: Fallback to FALLBACK_API_BASE if primary returned iframe or failed (only when FALLBACK_API_BASE is a distinct origin)
            if (!data && FALLBACK_API_BASE && FALLBACK_API_BASE !== API_BASE) {
                try {
                    const fallbackRes = await fetch(`${FALLBACK_API_BASE}/api/vod/resolve`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: itemId, episodeId: itemId, isEpisode: Boolean(isEpisode), title: displayTitle })
                    });
                    if (fallbackRes.ok) {
                        data = await fallbackRes.json();
                        activeBase = FALLBACK_API_BASE;
                    }
                } catch (err) {}
            }

            // Attempt 3: Use primaryBackupData if available, or retry primary only if Attempt 1 had a transient network error (not 404)
            if (!data) {
                if (primaryBackupData) {
                    data = primaryBackupData;
                    activeBase = API_BASE;
                } else if (primaryHttpStatus === 0 || primaryHttpStatus >= 500) {
                    try {
                        const retryRes = await fetch(`${API_BASE}/api/vod/resolve`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: itemId, episodeId: itemId, isEpisode: Boolean(isEpisode), title: displayTitle })
                        });
                        if (retryRes.ok) {
                            data = await retryRes.json();
                            activeBase = API_BASE;
                        }
                    } catch (err) {}
                }
            }

            if (!data) {
                if (openDownloadAfter) {
                    openVodDownloadModal(currentPlayingItem, false);
                }
                showStreamError('', 'تعذر الاتصال بسيرفر الأفلام والمسلسلات حالياً.');
                return;
            }

            const parsed = parseResolvedData(data, activeBase);
            currentPlayingItem.apiBase = activeBase;
            currentPlayingItem.mediaType = parsed.mediaType || '';
            currentPlayingItem.sources = parsed.sources;
            currentPlayingItem.options = parsed.options;
            currentPlayingItem.rawUrl = parsed.rawUrl || data.streamUrl || '';
            currentPlayingItem.primaryUrl = parsed.primaryUrl || '';
            currentPlayingItem.iframeUrl = parsed.iframeUrl || '';
            currentPlayingItem.downloadPageUrl = data.downloadPageUrl || '';
            currentPlayingItem.directDownloadUrl = data.directDownloadUrl || '';
            renderServerSourcesUI(parsed, parsed.activeOptionIndex || 0);

            if (openDownloadAfter) {
                triggerInstantFileDownload(currentPlayingItem);
            }

            if (parsed.mediaType === 'iframe' && parsed.iframeUrl) {
                loadIframeStream(parsed.iframeUrl);
                if (iframeVodHint && !_ytBridge.active) {
                    iframeVodHint.classList.remove('hidden');
                    setTimeout(() => { if (iframeVodHint) iframeVodHint.classList.add('hidden'); }, 8500);
                }
            } else {
                if (iframeVodHint) iframeVodHint.classList.add('hidden');
                if (parsed.primaryUrl) {
                    loadStreamUrl(parsed.primaryUrl, parsed.rawUrl);
                } else if (parsed.rawUrl) {
                    loadStreamUrl(parsed.rawUrl, '');
                } else {
                    showStreamError('', 'تعذر تشغيل هذا العرض من السيرفر الحالي، جرب سيرفر آخر.');
                }
            }
        }

        // VOD Download Controller Stubs (Safe fallbacks - Download feature completely removed)
        function extractFallbackDownloadPage() { return ''; }
        function startDirectVodDownloadUrl() {}
        function triggerInstantFileDownload() {}
        function openVodDownloadModal() {}

        if (vodLoadMoreBtn) {
            vodLoadMoreBtn.addEventListener('click', () => {
                if (currentMode === 'movies') {
                    currentMoviePage++;
                    fetchVodShowsByTopic(currentMovieTopicId, currentMoviePage, true);
                } else {
                    currentVodPage++;
                    fetchVodShowsByTopic(currentVodTopicId, currentVodPage, true);
                }
            });
        }

        // Retry & Next Channel handlers
        document.getElementById('retryStreamBtn').addEventListener('click', () => {
            if (currentPlayingItem && currentPlayingItem.type === 'vod') {
                playVodItem(currentPlayingItem.id, currentPlayingItem.name, currentPlayingItem.isEpisode, false);
            } else if (currentPlayingItem) {
                playLiveChannelObject(currentPlayingItem);
            } else {
                switchChannelFromList(currentChannelIndex);
            }
        });

        document.getElementById('nextChannelBtn').addEventListener('click', () => {
            const nextIdx = (currentChannelIndex + 1) % activePlaylist.length;
            switchChannelFromList(nextIdx);
        });

        // =====================================================================
        // PROFESSIONAL VOD & MEDIA PLAYER ENGINE (NETFLIX / SHAHID EXPERIENCE)
        // =====================================================================
        const vodScrubberWrap = document.getElementById('vodScrubberWrap');
        const vodCurrentTime = document.getElementById('vodCurrentTime');
        const vodDuration = document.getElementById('vodDuration');
        const vodScrubberTrack = document.getElementById('vodScrubberTrack');
        const vodScrubberBuffer = document.getElementById('vodScrubberBuffer');
        const vodScrubberPlayed = document.getElementById('vodScrubberPlayed');
        const vodScrubberThumb = document.getElementById('vodScrubberThumb');
        const vodScrubberTooltip = document.getElementById('vodScrubberTooltip');
        const seekBackBtn = document.getElementById('seekBackBtn');
        const seekForwardBtn = document.getElementById('seekForwardBtn');
        const nativeControlsBtn = document.getElementById('nativeControlsBtn');
        const iframeVodHint = document.getElementById('iframeVodHint');
        const doubleTapLeftRipple = document.getElementById('doubleTapLeftRipple');
        const doubleTapRightRipple = document.getElementById('doubleTapRightRipple');

        let isDraggingScrubber = false;
        let singleTapTimer = null;
        let lastTapTimestamp = 0;
        let lastTapCoords = { x: 0, y: 0 };

        function formatTime(sec) {
            if (!sec || isNaN(sec) || !isFinite(sec) || sec < 0) return '00:00';
            const s = Math.floor(sec);
            const hrs = Math.floor(s / 3600);
            const mins = Math.floor((s % 3600) / 60);
            const secs = s % 60;
            const pad = (n) => String(n).padStart(2, '0');
            if (hrs > 0) {
                return `${hrs}:${pad(mins)}:${pad(secs)}`;
            }
            return `${pad(mins)}:${pad(secs)}`;
        }

        function setPlayerModeToVOD(isVod) {
            const vodBtns = document.querySelectorAll('.vod-control-btn');
            if (isVod) {
                if (vodScrubberWrap) vodScrubberWrap.classList.add('active');
                vodBtns.forEach(b => b.classList.add('active-vod'));
                updateVodProgressUI();
            } else {
                if (vodScrubberWrap) vodScrubberWrap.classList.remove('active');
                vodBtns.forEach(b => b.classList.remove('active-vod'));
                if (iframeVodHint) iframeVodHint.classList.add('hidden');
                if (videoElement) videoElement.controls = false;
                if (nativeControlsBtn) nativeControlsBtn.classList.remove('is-active-toggle');
            }
        }

        function updateVodProgressUI() {
            if (_ytBridge && _ytBridge.active) {
                const cur = _ytBridge.currentTime || 0;
                const dur = _ytBridge.duration || 0;
                const hasDur = dur && isFinite(dur) && dur > 0;

                if (vodCurrentTime) vodCurrentTime.textContent = formatTime(cur);
                if (vodDuration) vodDuration.textContent = hasDur ? formatTime(dur) : '--:--';

                if (hasDur && !isDraggingScrubber) {
                    const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
                    if (vodScrubberPlayed) vodScrubberPlayed.style.width = `${pct}%`;
                    if (vodScrubberThumb) vodScrubberThumb.style.left = `${pct}%`;
                }
                return;
            }
            if (!videoElement) return;
            const cur = videoElement.currentTime || 0;
            const dur = videoElement.duration;
            const hasDur = dur && isFinite(dur) && dur > 0;

            if (vodCurrentTime) vodCurrentTime.textContent = formatTime(cur);
            if (vodDuration) vodDuration.textContent = hasDur ? formatTime(dur) : '--:--';

            if (hasDur && !isDraggingScrubber) {
                const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
                if (vodScrubberPlayed) vodScrubberPlayed.style.width = `${pct}%`;
                if (vodScrubberThumb) vodScrubberThumb.style.left = `${pct}%`;
                if (cur > 8 && typeof window.updateContinueWatchingVodProgress === 'function') {
                    window.updateContinueWatchingVodProgress(pct, cur);
                }
            }

            // Buffered amount
            if (hasDur && videoElement.buffered && videoElement.buffered.length > 0) {
                try {
                    let maxBuf = 0;
                    for (let i = 0; i < videoElement.buffered.length; i++) {
                        if (videoElement.buffered.start(i) <= cur && cur <= videoElement.buffered.end(i)) {
                            maxBuf = videoElement.buffered.end(i);
                            break;
                        }
                    }
                    if (!maxBuf) maxBuf = videoElement.buffered.end(videoElement.buffered.length - 1);
                    const bufPct = Math.min(100, Math.max(0, (maxBuf / dur) * 100));
                    if (vodScrubberBuffer) vodScrubberBuffer.style.width = `${bufPct}%`;
                } catch (e) {}
            }
        }

        function seekRelative(deltaSeconds) {
            if (_ytBridge && _ytBridge.active) {
                const cur = _ytBridge.currentTime || 0;
                const dur = (_ytBridge.duration && isFinite(_ytBridge.duration) && _ytBridge.duration > 0) ? _ytBridge.duration : null;
                let target = Math.max(0, cur + deltaSeconds);
                if (dur !== null) target = Math.min(dur, target);
                _ytBridge.currentTime = target;
                sendYtCommand('seekTo', [target, true]);
                updateVodProgressUI();
                return;
            }
            if (!videoElement) return;
            const cur = videoElement.currentTime || 0;
            const dur = (videoElement.duration && isFinite(videoElement.duration)) ? videoElement.duration : null;
            let target = Math.max(0, cur + deltaSeconds);
            if (dur !== null) target = Math.min(dur, target);
            try {
                videoElement.currentTime = target;
            } catch (e) {}
            updateVodProgressUI();
        }

        function triggerDoubleTapFeedback(side) {
            const rippleEl = side === 'right' ? doubleTapRightRipple : doubleTapLeftRipple;
            if (!rippleEl) return;
            rippleEl.classList.remove('show');
            void rippleEl.offsetWidth; // trigger reflow
            rippleEl.classList.add('show');
            setTimeout(() => {
                rippleEl.classList.remove('show');
            }, 650);
        }

        // Scrubber Track Scrubbing & Dragging
        function getScrubberFraction(clientX) {
            if (!vodScrubberTrack) return 0;
            const rect = vodScrubberTrack.getBoundingClientRect();
            if (rect.width <= 0) return 0;
            const pos = Math.max(0, Math.min(clientX - rect.left, rect.width));
            return pos / rect.width;
        }

        function applyScrub(fraction, commit) {
            const pct = Math.min(100, Math.max(0, fraction * 100));
            if (vodScrubberPlayed) vodScrubberPlayed.style.width = `${pct}%`;
            if (vodScrubberThumb) vodScrubberThumb.style.left = `${pct}%`;

            const dur = (_ytBridge && _ytBridge.active) ? _ytBridge.duration : videoElement.duration;
            if (dur && isFinite(dur) && dur > 0) {
                const targetTime = fraction * dur;
                if (vodCurrentTime) vodCurrentTime.textContent = formatTime(targetTime);
                if (vodScrubberTooltip) {
                    vodScrubberTooltip.style.left = `${pct}%`;
                    vodScrubberTooltip.textContent = formatTime(targetTime);
                }
                if (commit) {
                    if (_ytBridge && _ytBridge.active) {
                        _ytBridge.currentTime = targetTime;
                        sendYtCommand('seekTo', [targetTime, true]);
                    } else {
                        try {
                            videoElement.currentTime = targetTime;
                        } catch (e) {}
                    }
                }
            }
        }

        if (vodScrubberTrack) {
            vodScrubberTrack.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                isDraggingScrubber = true;
                vodScrubberTrack.classList.add('dragging');
                try { vodScrubberTrack.setPointerCapture(e.pointerId); } catch (err) {}
                const frac = getScrubberFraction(e.clientX);
                applyScrub(frac, false);
            });

            vodScrubberTrack.addEventListener('pointermove', (e) => {
                const frac = getScrubberFraction(e.clientX);
                if (isDraggingScrubber) {
                    applyScrub(frac, false);
                } else {
                    const dur = (_ytBridge && _ytBridge.active) ? _ytBridge.duration : videoElement.duration;
                    if (dur && isFinite(dur) && dur > 0) {
                        const targetTime = frac * dur;
                        if (vodScrubberTooltip) {
                            vodScrubberTooltip.style.left = `${frac * 100}%`;
                            vodScrubberTooltip.textContent = formatTime(targetTime);
                        }
                    }
                }
            });

            vodScrubberTrack.addEventListener('pointerup', (e) => {
                if (isDraggingScrubber) {
                    const frac = getScrubberFraction(e.clientX);
                    applyScrub(frac, true);
                    isDraggingScrubber = false;
                    vodScrubberTrack.classList.remove('dragging');
                    try { vodScrubberTrack.releasePointerCapture(e.pointerId); } catch (err) {}
                }
            });

            vodScrubberTrack.addEventListener('pointercancel', (e) => {
                if (isDraggingScrubber) {
                    isDraggingScrubber = false;
                    vodScrubberTrack.classList.remove('dragging');
                    try { vodScrubberTrack.releasePointerCapture(e.pointerId); } catch (err) {}
                    updateVodProgressUI();
                }
            });
        }

        // Fast Skip Buttons
        if (seekBackBtn) {
            seekBackBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                seekRelative(-10);
                triggerDoubleTapFeedback('left');
            });
        }

        if (seekForwardBtn) {
            seekForwardBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                seekRelative(10);
                triggerDoubleTapFeedback('right');
            });
        }

        // Toggle Native Phone Player Controls
        if (nativeControlsBtn) {
            nativeControlsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!videoElement || (_ytBridge && _ytBridge.active)) return;
                const willEnable = !videoElement.controls;
                videoElement.controls = willEnable;
                if (willEnable) {
                    nativeControlsBtn.classList.add('is-active-toggle');
                    nativeControlsBtn.title = 'إلغاء مشغل الهاتف الافتراضي والعودة للواجهة المخصصة';
                } else {
                    nativeControlsBtn.classList.remove('is-active-toggle');
                    nativeControlsBtn.title = 'تفعيل مشغل الهاتف الافتراضي (Native Controls)';
                }
            });
        }

        // Dynamic Video Container Aspect Ratio (Auto-Fits Movie/Video Dimensions + Manual Fit/Zoom/Stretch Toggle)
        const aspectRatioBtn = document.getElementById('aspectRatioBtn');
        let currentVideoFitMode = 'auto'; // 'auto' | 'cover' | 'fill'
        let aspectHudTimer = null;

        function syncDynamicVideoAspectRatio() {
            if (!videoContainer || !videoElement) return;
            const standbyEl = document.getElementById('standbyVideoPlayer');

            // Apply object-fit mode
            const fitStyle = currentVideoFitMode === 'cover'
                ? 'cover'
                : (currentVideoFitMode === 'fill' ? 'fill' : 'contain');
            videoElement.style.objectFit = fitStyle;
            if (standbyEl) standbyEl.style.objectFit = fitStyle;

            // In fullscreen, let screen dimensions rule
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                videoContainer.style.paddingTop = '';
                return;
            }

            // Read actual video intrinsic dimensions
            const vw = videoElement.videoWidth || (standbyEl && standbyEl.videoWidth) || 0;
            const vh = videoElement.videoHeight || (standbyEl && standbyEl.videoHeight) || 0;

            if (vw > 0 && vh > 0 && currentVideoFitMode === 'auto') {
                // Calculate exact aspect ratio percentage (height / width * 100)
                let pct = (vh / vw) * 100;
                // Clamp between ultra-wide cinema (36% ~ 2.75:1) and classic 4:3 / vertical-friendly (75%)
                pct = Math.max(38, Math.min(75, pct));
                videoContainer.style.paddingTop = `${pct.toFixed(2)}%`;
            } else {
                // Default 16:9 widescreen frame when in cover/fill mode or before metadata loads
                videoContainer.style.paddingTop = '56.25%';
            }
        }

        ['loadedmetadata', 'loadeddata', 'playing', 'resize'].forEach(evtName => {
            videoElement.addEventListener(evtName, syncDynamicVideoAspectRatio);
        });
        document.addEventListener('fullscreenchange', syncDynamicVideoAspectRatio);
        document.addEventListener('webkitfullscreenchange', syncDynamicVideoAspectRatio);

        if (aspectRatioBtn) {
            aspectRatioBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (currentVideoFitMode === 'auto') {
                    currentVideoFitMode = 'cover';
                } else if (currentVideoFitMode === 'cover') {
                    currentVideoFitMode = 'fill';
                } else {
                    currentVideoFitMode = 'auto';
                }
                syncDynamicVideoAspectRatio();

                const modeLabels = {
                    auto: '📐 المقاس: تلقائي (مطابق لأبعاد الفيلم)',
                    cover: '🔍 المقاس: ملء الشاشة السينمائية (بدون حواف)',
                    fill: '↔️ المقاس: تمديد كامل للشاشة'
                };
                if (aspectRatioBtn) {
                    if (currentVideoFitMode !== 'auto') {
                        aspectRatioBtn.classList.add('is-active-toggle');
                    } else {
                        aspectRatioBtn.classList.remove('is-active-toggle');
                    }
                }
                showSwipeHUD(modeLabels[currentVideoFitMode], '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="4" width="20" height="16" rx="2"/></svg>');
                if (aspectHudTimer) clearTimeout(aspectHudTimer);
                aspectHudTimer = setTimeout(() => {
                    hideSwipeHUD();
                }, 1600);
            });
        }

        // Controls Bindings & Touch Handlers
        const playPauseBtn = document.getElementById('playPauseBtn');
        const playPauseIcon = document.getElementById('playPauseIcon');
        const centerPlayOverlay = document.getElementById('centerPlayOverlay');
        const centerPlayBtn = document.getElementById('centerPlayBtn');
        const centerPlayIcon = document.getElementById('centerPlayIcon');

        function togglePlayPause() {
            if (_ytBridge && _ytBridge.active) {
                _ytBridge.playing = !_ytBridge.playing;
                sendYtCommand(_ytBridge.playing ? 'playVideo' : 'pauseVideo', []);
                syncYtBridgeIcons();
                return;
            }
            if (videoElement.paused) {
                window._userExplicitlyPaused = false;
                videoElement.play().catch(() => {});
            } else {
                window._userExplicitlyPaused = true;
                videoElement.pause();
            }
        }

        playPauseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            togglePlayPause();
        });

        if (centerPlayBtn) {
            centerPlayBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                togglePlayPause();
            });
        }

        // Touch Swipe Gesture for Video Player (Swiping left/right changes channel in live mode)
        let touchStartX = 0;
        let touchStartY = 0;
        let touchStartTime = 0;
        let isSwiping = false;
        let lastSwipeTime = 0;
        let pendingTargetIndex = -1;

        const swipeHUD = document.getElementById('swipeHUD');
        const swipeHUDText = document.getElementById('swipeHUDText');
        const swipeHUDIcon = document.getElementById('swipeHUDIcon');

        function showSwipeHUD(text, iconSvg) {
            if (swipeHUDText) swipeHUDText.textContent = text;
            if (swipeHUDIcon && iconSvg) swipeHUDIcon.innerHTML = iconSvg;
            if (swipeHUD) swipeHUD.classList.add('visible');
        }

        function hideSwipeHUD() {
            if (swipeHUD) swipeHUD.classList.remove('visible');
        }

        videoContainer.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1) return;
            if (e.target.closest('.control-action-btn') || e.target.closest('.overlay-btn') || e.target.closest('.buffering-hud-pill') || e.target.closest('select') || e.target.closest('#vodScrubberTrack')) {
                return;
            }
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchStartTime = Date.now();
            isSwiping = false;
            pendingTargetIndex = -1;
        }, { passive: true });

        videoContainer.addEventListener('touchmove', (e) => {
            if (!touchStartX || e.touches.length !== 1 || !activePlaylist.length) return;
            // Only perform channel swipe in Live TV / Channels mode, not when watching a VOD movie/episode
            if (currentPlayingItem && currentPlayingItem.type === 'vod') return;

            const currentX = e.touches[0].clientX;
            const currentY = e.touches[0].clientY;
            const deltaX = currentX - touchStartX;
            const deltaY = currentY - touchStartY;

            if (Math.abs(deltaX) > 18 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
                isSwiping = true;

                if (deltaX < 0) {
                    pendingTargetIndex = (currentChannelIndex + 1) % activePlaylist.length;
                    const nextCh = activePlaylist[pendingTargetIndex];
                    showSwipeHUD(`القناة التالية: ${nextCh.name}`, '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>');
                } else {
                    pendingTargetIndex = (currentChannelIndex - 1 + activePlaylist.length) % activePlaylist.length;
                    const prevCh = activePlaylist[pendingTargetIndex];
                    showSwipeHUD(`القناة السابقة: ${prevCh.name}`, '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>');
                }
            }
        }, { passive: true });

        videoContainer.addEventListener('touchend', () => {
            if (!touchStartX) return;
            const touchEndTime = Date.now();
            const deltaTime = touchEndTime - touchStartTime;

            if (isSwiping && pendingTargetIndex !== -1 && deltaTime < 900 && activePlaylist[pendingTargetIndex]) {
                lastSwipeTime = Date.now();
                const targetIdx = pendingTargetIndex;
                const targetCh = activePlaylist[targetIdx];

                showSwipeHUD(`جاري التبديل إلى ${targetCh.name}...`, '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polyline></svg>');
                setTimeout(() => { hideSwipeHUD(); }, 1200);

                switchChannelFromList(targetIdx);
            } else {
                hideSwipeHUD();
            }

            touchStartX = 0;
            touchStartY = 0;
            pendingTargetIndex = -1;
            setTimeout(() => { isSwiping = false; }, 300);
        });

        videoContainer.addEventListener('touchcancel', () => {
            touchStartX = 0;
            touchStartY = 0;
            isSwiping = false;
            pendingTargetIndex = -1;
            hideSwipeHUD();
        });

        // Video Container Smart Single Tap / Double Tap Gestures
        videoContainer.addEventListener('click', (e) => {
            if (isSwiping || (Date.now() - lastSwipeTime < 400)) {
                return;
            }
            if (e.target.closest('.control-action-btn') || e.target.closest('.overlay-btn') || e.target.closest('.buffering-hud-pill') || e.target.closest('select') || e.target.closest('#vodScrubberTrack') || e.target.tagName === 'IFRAME') {
                return;
            }

            const now = Date.now();
            const rect = videoContainer.getBoundingClientRect();
            const clickX = e.clientX;
            const clickY = e.clientY;
            const timeSinceLast = now - lastTapTimestamp;
            const dist = Math.hypot(clickX - lastTapCoords.x, clickY - lastTapCoords.y);

            // Double Tap Detection: Occurs within 320ms and within 50px
            if (timeSinceLast < 320 && dist < 50) {
                if (singleTapTimer) {
                    clearTimeout(singleTapTimer);
                    singleTapTimer = null;
                }
                lastTapTimestamp = 0;

                const relativeX = clickX - rect.left;
                const width = rect.width || 1;

                // Right 45% -> Seek Forward 10s
                if (relativeX > width * 0.55) {
                    seekRelative(10);
                    triggerDoubleTapFeedback('right');
                }
                // Left 45% -> Seek Backward 10s
                else if (relativeX < width * 0.45) {
                    seekRelative(-10);
                    triggerDoubleTapFeedback('left');
                }
                // Center -> Play/Pause
                else {
                    togglePlayPause();
                }
                return;
            }

            // Single Tap: schedule after 260ms in case user is double-tapping
            lastTapTimestamp = now;
            lastTapCoords = { x: clickX, y: clickY };
            if (singleTapTimer) clearTimeout(singleTapTimer);
            singleTapTimer = setTimeout(() => {
                singleTapTimer = null;
                togglePlayPause();
            }, 260);
        });

        // Global Keyboard Shortcuts (Space, J/L/Arrows, F, M)
        window.addEventListener('keydown', (e) => {
            const activeTag = (document.activeElement && document.activeElement.tagName) || '';
            if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

            if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
                e.preventDefault();
                togglePlayPause();
            } else if (e.key === 'ArrowRight' || e.key === 'l' || e.key === 'L') {
                e.preventDefault();
                seekRelative(10);
                triggerDoubleTapFeedback('right');
            } else if (e.key === 'ArrowLeft' || e.key === 'j' || e.key === 'J') {
                e.preventDefault();
                seekRelative(-10);
                triggerDoubleTapFeedback('left');
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                if (fullScreenBtn) fullScreenBtn.click();
            } else if (e.key === 'm' || e.key === 'M') {
                e.preventDefault();
                if (volumeMuteBtn) volumeMuteBtn.click();
            }
        });

        videoElement.addEventListener('play', () => {
            window._userExplicitlyPaused = false;
            window._wasPlayingBeforeBrowserExit = true;
            try {
                videoElement.autoPictureInPicture = true;
                videoElement.disablePictureInPicture = false;
                videoElement.setAttribute('autopictureinpicture', '');
            } catch (e) {}
            if (typeof window._syncMediaSessionForAutoPiP === 'function') {
                window._syncMediaSessionForAutoPiP();
            }
            playPauseIcon.innerHTML = '<rect x="6" y="4" width="4" height="16" fill="currentColor"></rect><rect x="14" y="4" width="4" height="16" fill="currentColor"></rect>';
            if (centerPlayIcon) {
                centerPlayIcon.innerHTML = '<rect x="6" y="4" width="4" height="16" fill="currentColor"></rect><rect x="14" y="4" width="4" height="16" fill="currentColor"></rect>';
            }
            if (centerPlayOverlay) {
                centerPlayOverlay.classList.add('hidden');
            }
            const isVod = currentPlayingItem && currentPlayingItem.type === 'vod';
            document.getElementById('playerStatusText').textContent = isVod ? 'يعمل الآن' : 'مباشر';
        });

        videoElement.addEventListener('pause', () => {
            // If browser is hidden/minimized and user did NOT explicitly pause, keep stream alive in PiP / background
            if (document.hidden && !window._userExplicitlyPaused && currentPlayingItem && !window._networkBlocked) {
                setTimeout(() => {
                    if (document.hidden && !window._userExplicitlyPaused && videoElement && videoElement.paused) {
                        if (hlsInstance) {
                            try { hlsInstance.startLoad(); } catch (e) {}
                        }
                        videoElement.play().catch(() => {});
                    }
                }, 80);
                return;
            }
            playPauseIcon.innerHTML = '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"></polygon>';
            if (centerPlayIcon) {
                centerPlayIcon.innerHTML = '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"></polygon>';
            }
            if (centerPlayOverlay && !iframePlayerEl) {
                centerPlayOverlay.classList.remove('hidden');
            }
            document.getElementById('playerStatusText').textContent = 'متوقف مؤقتاً';
        });

        videoElement.addEventListener('waiting', () => {
            const now = Date.now();
            _lastPlayerWaitingTimestamp = now;
            if (!window._silentQualitySwapActive) {
                bufferingOverlay.classList.remove('hidden');
                if (centerPlayOverlay) centerPlayOverlay.classList.add('hidden');
            }
        });

        videoElement.addEventListener('loadeddata', () => {
            if (!videoElement.paused && videoElement.readyState >= 2) {
                bufferingOverlay.classList.add('hidden');
                forceVideoSurfaceRepaint();
            }
        });

        videoElement.addEventListener('canplay', () => {
            if (!videoElement.paused && videoElement.readyState >= 2) {
                bufferingOverlay.classList.add('hidden');
                forceVideoSurfaceRepaint();
            }
        });

        videoElement.addEventListener('playing', () => {
            errorOverlay.classList.add('hidden');
            if (centerPlayOverlay) centerPlayOverlay.classList.add('hidden');
            if (videoElement.readyState >= 2) {
                bufferingOverlay.classList.add('hidden');
            }
            forceVideoSurfaceRepaint();
        });

        videoElement.addEventListener('timeupdate', () => {
            if (!videoElement.paused && videoElement.readyState >= 2) {
                if (!bufferingOverlay.classList.contains('hidden')) {
                    bufferingOverlay.classList.add('hidden');
                    forceVideoSurfaceRepaint();
                }
            }
            updateVodProgressUI();
        });
        videoElement.addEventListener('durationchange', updateVodProgressUI);
        videoElement.addEventListener('loadedmetadata', updateVodProgressUI);
        videoElement.addEventListener('progress', updateVodProgressUI);

        // Quick Channel Navigation Buttons (Top & Mobile Bar)
        const prevChannelTopBtn = document.getElementById('prevChannelTopBtn');
        const nextChannelTopBtn = document.getElementById('nextChannelTopBtn');
        const mobileNextChannelBtn = document.getElementById('mobileNextChannelBtn');

        if (prevChannelTopBtn) {
            prevChannelTopBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!activePlaylist.length) return;
                const prevIdx = (currentChannelIndex - 1 + activePlaylist.length) % activePlaylist.length;
                switchChannelFromList(prevIdx);
            });
        }

        if (nextChannelTopBtn) {
            nextChannelTopBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!activePlaylist.length) return;
                const nextIdx = (currentChannelIndex + 1) % activePlaylist.length;
                switchChannelFromList(nextIdx);
            });
        }

        if (mobileNextChannelBtn) {
            mobileNextChannelBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!activePlaylist.length) return;
                const nextIdx = (currentChannelIndex + 1) % activePlaylist.length;
                switchChannelFromList(nextIdx);
            });
        }

        // Reload Stream with physical spin feedback
        const reloadBtn = document.getElementById('reloadStreamBtn');
        if (reloadBtn) {
            reloadBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                reloadBtn.classList.remove('spin-reload');
                void reloadBtn.offsetWidth;
                reloadBtn.classList.add('spin-reload');
                if (currentPlayingItem && currentPlayingItem.type === 'vod') {
                    playVodItem(currentPlayingItem.id, currentPlayingItem.name, currentPlayingItem.isEpisode);
                } else if (currentPlayingItem) {
                    playLiveChannelObject(currentPlayingItem);
                } else {
                    switchChannelFromList(currentChannelIndex);
                }
            });
        }

        // Volume & Mute
        const volumeRange = document.getElementById('volumeRange');
        const volumeMuteBtn = document.getElementById('volumeMuteBtn');
        const volumeIcon = document.getElementById('volumeIcon');

        if (volumeRange) {
            volumeRange.addEventListener('input', (e) => {
                const vol = parseFloat(e.target.value);
                videoElement.volume = vol;
                videoElement.muted = (vol === 0);
                if (_ytBridge && _ytBridge.active) {
                    _ytBridge.volume = Math.round(vol * 100);
                    _ytBridge.muted = (vol === 0);
                    if (vol === 0) {
                        sendYtCommand('mute', []);
                    } else {
                        sendYtCommand('unMute', []);
                        sendYtCommand('setVolume', [Math.round(vol * 100)]);
                    }
                }
                updateVolumeIcon();
            });
        }

        volumeMuteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (_ytBridge && _ytBridge.active) {
                _ytBridge.muted = !_ytBridge.muted;
                sendYtCommand(_ytBridge.muted ? 'mute' : 'unMute', []);
                videoElement.muted = _ytBridge.muted;
                updateVolumeIcon();
                return;
            }
            videoElement.muted = !videoElement.muted;
            updateVolumeIcon();
        });

        function updateVolumeIcon() {
            const isMutedNow = (_ytBridge && _ytBridge.active)
                ? (_ytBridge.muted || _ytBridge.volume === 0)
                : (videoElement.muted || videoElement.volume === 0);
            if (isMutedNow) {
                volumeIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>';
                volumeMuteBtn.classList.add('is-muted');
                volumeMuteBtn.title = 'إلغاء كتم الصوت';
            } else {
                volumeIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>';
                volumeMuteBtn.classList.remove('is-muted');
                volumeMuteBtn.title = 'كتم الصوت';
            }
        }

        // Fullscreen (Cross-Browser & iOS Safari)
        const fullScreenBtn = document.getElementById('fullScreenBtn');
        if (fullScreenBtn) {
            fullScreenBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isFS = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                if (!isFS) {
                    const req = videoContainer.requestFullscreen || videoContainer.webkitRequestFullscreen || videoContainer.mozRequestFullScreen || videoContainer.msRequestFullscreen;
                    if (req) {
                        req.call(videoContainer).catch(() => {
                            if (videoElement.webkitEnterFullscreen) videoElement.webkitEnterFullscreen();
                        });
                    } else if (videoElement.webkitEnterFullscreen) {
                        videoElement.webkitEnterFullscreen();
                    }
                } else {
                    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
                    if (exit) {
                        exit.call(document);
                    }
                }
            });
        }

        // Ensure Theater Mode is always off (removed per user request)
        document.body.classList.remove('theater-mode');
        try { localStorage.removeItem('shabab_theater_mode'); } catch (e) {}

        // =====================================================================
        // DEDICATED MASSTV SECTION (85 LIVE BOUQUETS • 113 MOVIE CATS • 54 SERIES CATS)
        // =====================================================================
        let masstvCatalogCache = null;
        let currentMasstvSubTab = 'live'; // 'live' | 'movies' | 'series'
        let currentMasstvCategoryId = '';
        let currentMasstvPage = 1;

        window.openMasstvDirectTab = function(tabName) {
            currentMasstvSubTab = tabName || 'live';
            currentMasstvCategoryId = '';
            currentMasstvPage = 1;
            switchAppMode('masstv');
        };

        function renderMasstvTopTabsBar() {
            let bar = document.getElementById('masstvTopTabsBar');
            if (currentMode !== 'masstv') {
                if (bar) bar.style.display = 'none';
                return;
            }
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'masstvTopTabsBar';
                bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0 10px;padding:6px;background:rgba(11,18,34,0.94);border:1px solid rgba(245,158,11,0.35);border-radius:14px;flex-wrap:wrap;';
                channelsGrid.parentNode.insertBefore(bar, channelsGrid);
            }
            bar.style.display = 'flex';
            const liveCount = (masstvCatalogCache && masstvCatalogCache.liveCategories && masstvCatalogCache.liveCategories.length) || 85;
            const vodCount = (masstvCatalogCache && masstvCatalogCache.vodCategories && masstvCatalogCache.vodCategories.length) || 113;
            const seriesCount = (masstvCatalogCache && masstvCatalogCache.seriesCategories && masstvCatalogCache.seriesCategories.length) || 54;

            const isLive = currentMasstvSubTab === 'live';
            const isMovies = currentMasstvSubTab === 'movies';
            const isSeries = currentMasstvSubTab === 'series';

            bar.innerHTML = `
                <button type="button" id="masstvTabLiveBtn" style="flex:1;min-width:160px;padding:10px 14px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isLive ? '#38bdf8' : 'rgba(148,163,184,0.18)'};background:${isLive ? 'linear-gradient(135deg,#0284c7,#1d4ed8)' : 'rgba(15,23,42,0.85)'};color:${isLive ? '#ffffff' : '#cbd5e1'};display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.2s;">
                    <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:4px;"><path d="M2 12h20"/><path d="M7 12a5 5 0 0 1 10 0"/><path d="M4 12a8 8 0 0 1 16 0"/></svg>البث المباشر</span>
                </button>
                <button type="button" id="masstvTabMoviesBtn" style="flex:1;min-width:160px;padding:10px 14px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isMovies ? '#818cf8' : 'rgba(148,163,184,0.18)'};background:${isMovies ? 'linear-gradient(135deg,#4f46e5,#3730a3)' : 'rgba(15,23,42,0.85)'};color:${isMovies ? '#ffffff' : '#cbd5e1'};display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.2s;">
                    <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:4px;"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 8h4"/><path d="M3 16h4"/><path d="M17 8h4"/><path d="M17 16h4"/></svg>مكتبة الأفلام VOD</span>
                </button>
                <button type="button" id="masstvTabSeriesBtn" style="flex:1;min-width:160px;padding:10px 14px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isSeries ? '#c084fc' : 'rgba(148,163,184,0.18)'};background:${isSeries ? 'linear-gradient(135deg,#9333ea,#6b21a8)' : 'rgba(15,23,42,0.85)'};color:${isSeries ? '#ffffff' : '#cbd5e1'};display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.2s;">
                    <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:4px;"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>مكتبة المسلسلات</span>
                </button>
            `;

            document.getElementById('masstvTabLiveBtn').onclick = function() {
                currentMasstvSubTab = 'live';
                currentMasstvCategoryId = '';
                currentMasstvPage = 1;
                loadMasstvDedicatedSection();
            };
            document.getElementById('masstvTabMoviesBtn').onclick = function() {
                currentMasstvSubTab = 'movies';
                currentMasstvCategoryId = '';
                currentMasstvPage = 1;
                loadMasstvDedicatedSection();
            };
            document.getElementById('masstvTabSeriesBtn').onclick = function() {
                currentMasstvSubTab = 'series';
                currentMasstvCategoryId = '';
                currentMasstvPage = 1;
                loadMasstvDedicatedSection();
            };
        }

        async function loadMasstvDedicatedSection() {
            const matchTopBar = document.getElementById('matchesTopTabsBar');
            if (matchTopBar) matchTopBar.style.display = 'none';
            const hlBar = document.getElementById('highlightLeagueSubBar');
            if (hlBar) hlBar.style.display = 'none';
            quick9SubFilters.style.display = 'none';
            topicsStrip.style.display = 'flex';
            topicDropdownWrap.style.display = 'inline-flex';

            renderMasstvTopTabsBar();

            if (!masstvCatalogCache) {
                renderGridLoading('جاري جلب فهرس مكتبة MASSTV الشاملة (85 باقة بث • 113 قسم أفلام • 54 قسم مسلسلات)...');
                try {
                    const res = await fetch(`${API_BASE}/api/masstv/catalog`);
                    masstvCatalogCache = await res.json();
                } catch (e) {
                    masstvCatalogCache = { liveCategories: [], vodCategories: [], seriesCategories: [] };
                }
                renderMasstvTopTabsBar();
            }

            const rawCats = currentMasstvSubTab === 'live'
                ? (masstvCatalogCache.liveCategories || [])
                : (currentMasstvSubTab === 'movies'
                    ? (masstvCatalogCache.vodCategories || [])
                    : (masstvCatalogCache.seriesCategories || []));

            if (!currentMasstvCategoryId) {
                currentMasstvCategoryId = (rawCats[0] && rawCats[0].id) ? String(rawCats[0].id) : 'all';
            }

            const formattedTopics = rawCats.map(function(c) {
                return { id: String(c.id), name: c.name, image: '' };
            }).concat([
                {
                    id: 'all',
                    name: currentMasstvSubTab === 'live'
                        ? `عرض كل الباقات (${rawCats.length || 85})`
                        : (currentMasstvSubTab === 'movies'
                            ? `عرض كل الأفلام (${rawCats.length || 113})`
                            : `عرض كل المسلسلات (${rawCats.length || 54})`),
                    image: ''
                }
            ]);

            renderTopicsControls(formattedTopics, currentMasstvCategoryId, function(newCatId) {
                currentMasstvCategoryId = newCatId;
                currentMasstvPage = 1;
                loadMasstvItemsForCurrentTab('', 1, false);
            });

            loadMasstvItemsForCurrentTab('', 1, false);
        }

        async function loadMasstvItemsForCurrentTab(searchQuery, pageNum, append) {
            const q = String(searchQuery || '').trim();
            const catId = q ? 'all' : (currentMasstvCategoryId || 'all');

            if (currentMasstvSubTab === 'live') {
                channelsSectionTitle.textContent = q
                    ? `بحث قنوات MASSTV المباشرة: "${q}"`
                    : 'قنوات MASSTV المباشرة';
                vodPaginationWrap.style.display = 'none';
                renderGridLoading('جاري جلب قنوات البث المباشر من MASSTV...');
                try {
                    const res = await fetch(`${API_BASE}/api/masstv/live?categoryId=${encodeURIComponent(catId)}&q=${encodeURIComponent(q)}&limit=500`);
                    const data = await res.json();
                    const channels = (data && Array.isArray(data.channels)) ? data.channels : [];
                    renderChannelsList(channels, false);
                } catch (e) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر جلب قنوات MASSTV حالياً.</div>`;
                }
            } else if (currentMasstvSubTab === 'movies') {
                channelsSectionTitle.textContent = q
                    ? `بحث أفلام MASSTV VOD: "${q}"`
                    : 'مكتبة أفلام MASSTV VOD';
                if (!append) renderGridLoading('جاري جلب أفلام MASSTV...');
                try {
                    const res = await fetch(`${API_BASE}/api/masstv/movies?categoryId=${encodeURIComponent(catId)}&q=${encodeURIComponent(q)}&page=${pageNum}&limit=60`);
                    const data = await res.json();
                    const movies = (data && Array.isArray(data.movies)) ? data.movies : [];
                    if (append) {
                        currentVodShowsList = currentVodShowsList.concat(movies);
                    } else {
                        currentVodShowsList = movies;
                    }
                    renderVodShowsGrid(currentVodShowsList, Boolean(data && data.hasMore));
                    if (vodLoadMoreBtn) {
                        vodLoadMoreBtn.onclick = function() {
                            currentMasstvPage++;
                            loadMasstvItemsForCurrentTab(q, currentMasstvPage, true);
                        };
                    }
                } catch (e) {
                    if (!append) channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر جلب الأفلام حالياً.</div>`;
                }
            } else {
                channelsSectionTitle.textContent = q
                    ? `بحث مسلسلات MASSTV: "${q}"`
                    : 'مكتبة مسلسلات MASSTV';
                if (!append) renderGridLoading('جاري جلب مسلسلات MASSTV...');
                try {
                    const res = await fetch(`${API_BASE}/api/masstv/series?categoryId=${encodeURIComponent(catId)}&q=${encodeURIComponent(q)}&page=${pageNum}&limit=60`);
                    const data = await res.json();
                    const series = (data && Array.isArray(data.series)) ? data.series : [];
                    if (append) {
                        currentVodShowsList = currentVodShowsList.concat(series);
                    } else {
                        currentVodShowsList = series;
                    }
                    renderVodShowsGrid(currentVodShowsList, Boolean(data && data.hasMore));
                    if (vodLoadMoreBtn) {
                        vodLoadMoreBtn.onclick = function() {
                            currentMasstvPage++;
                            loadMasstvItemsForCurrentTab(q, currentMasstvPage, true);
                        };
                    }
                } catch (e) {
                    if (!append) channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر جلب المسلسلات حالياً.</div>`;
                }
            }
        }

        // Main Section Mode Tabs (`home` | `tv` | `matches` | `movies` | `vod` | `masstv` | `radio` | `favorites`)
        function switchAppMode(targetMode, skipAutoChannelPlay, skipLibraryReload) {
            const prevMode = currentMode;
            currentMode = targetMode || 'home';

            if (currentMode === 'home') {
                document.body.classList.add('home-mode');
                // Pause any active playback when visitor returns to standalone Home view
                try {
                    if (hlsInstance) hlsInstance.stopLoad();
                    if (videoElement && !videoElement.paused) videoElement.pause();
                    clearIframePlayer();
                } catch (e) {}
            } else {
                document.body.classList.remove('home-mode');
            }

            const subBar = document.getElementById('highlightLeagueSubBar');
            const matchesBar = document.getElementById('matchesTopTabsBar');
            const masstvBar = document.getElementById('masstvTopTabsBar');
            const moviesSrcBar = document.getElementById('moviesTopSourceBar');
            const seriesSrcBar = document.getElementById('seriesTopSourceBar');
            if (currentMode !== 'matches') {
                if (matchesBar) matchesBar.style.display = 'none';
            }
            if (currentMode !== 'masstv') {
                if (masstvBar) masstvBar.style.display = 'none';
            }
            if (currentMode !== 'movies') {
                if (moviesSrcBar) moviesSrcBar.style.display = 'none';
            }
            if (currentMode !== 'vod') {
                if (seriesSrcBar) seriesSrcBar.style.display = 'none';
            }
            if (currentMode !== 'tv' && currentMode !== 'radio' && currentMode !== 'vod' && currentMode !== 'movies') {
                hideBouquetsHelperBars();
            }
            if (subBar && !(currentMode === 'matches' && currentMatchesSubTab === 'highlights') && !(currentMode === 'vod' && currentVodTopicId === 'sports_highlights')) {
                subBar.style.display = 'none';
            }
            if (!skipLibraryReload || prevMode !== currentMode) {
                channelsGrid.style.display = '';
                channelsGrid.style.flexDirection = '';
                channelsGrid.style.gridTemplateColumns = '';
                channelsGrid.style.gap = '';
            }

            document.querySelectorAll('#bottomDockNav .dock-nav-item, #mainModeTabs .filter-btn, .sami-header-nav-btn').forEach(b => {
                if (b.dataset.mode === currentMode) {
                    b.classList.add('active');
                } else {
                    b.classList.remove('active');
                }
            });

            if (currentMode === 'home') {
                if (typeof window.renderHomeContinueWatchingRow === 'function') {
                    window.renderHomeContinueWatchingRow();
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            // If caller is about to open a specific VOD item via openVodShowOrPlayMovie, prepare header bars without overwriting channelsGrid
            if (skipLibraryReload && (currentMode === 'vod' || currentMode === 'movies')) {
                quick9SubFilters.style.display = 'none';
                topicsStrip.style.display = 'none';
                if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
                renderMoviesTopSourceBar();
                renderSeriesTopSourceBar();
                return;
            }

            // When entering a player tab for the first time without an active stream, start default channel unless caller is about to play a specific item
            if (!skipAutoChannelPlay && !currentPlayingItem && (currentMode === 'tv' || currentMode === 'matches' || currentMode === 'favorites')) {
                const lastWatched = readLocalCache(CACHE_KEYS.LAST_WATCHED, null);
                if (lastWatched && lastWatched.id) {
                    playLiveChannelObject(lastWatched, false);
                } else if (typeof CHANNELS_DATA !== 'undefined' && CHANNELS_DATA.length > 0) {
                    playLiveChannelObject(CHANNELS_DATA[0], false);
                }
            } else if (!skipAutoChannelPlay && currentPlayingItem && videoElement && videoElement.paused && currentPlayingItem.type !== 'vod') {
                try {
                    if (hlsInstance) hlsInstance.startLoad();
                    videoElement.play().catch(() => {});
                } catch (e) {}
            }

            if (currentMode === 'tv') {
                loadTopicsAndChannels('tv');
            } else if (currentMode === 'radio') {
                loadTopicsAndChannels('radio');
            } else if (currentMode === 'matches') {
                loadDailySportMatches();
            } else if (currentMode === 'movies') {
                loadMoviesLibrary();
            } else if (currentMode === 'vod') {
                loadVodLibrary();
            } else if (currentMode === 'masstv') {
                loadMasstvDedicatedSection();
            } else if (currentMode === 'favorites') {
                loadFavoriteChannelsSection();
            }
        }

        // Home Section Interactive Actions (Transitions visitor from Home to Player immediately on click)
        window.switchAppTab = function(tabMode) {
            switchAppMode(tabMode || 'tv', false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        window.playHomeChannel = function(channelId, channelName) {
            const chId = channelId || 'live_tv_beinsport1';
            const chName = channelName || 'beIN SPORTS 1 HD';
            switchAppMode('tv', true);
            playLiveChannelObject({
                id: chId,
                apiChannelId: chId,
                name: chName,
                image: 'img/c1.jpg'
            }, true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        window.playHomeChannelSearch = async function(queryStr) {
            const q = String(queryStr || '').trim();
            switchAppMode('tv', true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (globalSmartSearchInput) globalSmartSearchInput.value = q;
            executeSmartSearch(q);
            try {
                const res = await fetch(`${API_BASE}/api/search-channels?q=${encodeURIComponent(q)}`);
                const data = await res.json();
                const list = (data && Array.isArray(data.channels)) ? data.channels : [];
                if (list.length > 0) {
                    playLiveChannelObject(list[0], true);
                }
            } catch (e) {}
        };

        window.playHomeMatch = function(channelId, matchTitle, channelName) {
            const chId = channelId || 'live_tv_beinsport1';
            const chName = channelName || 'beIN SPORTS 1 HD';
            const fullTitle = matchTitle ? `${matchTitle} (${chName})` : chName;
            switchAppMode('matches', true);
            playLiveChannelObject({
                id: chId,
                apiChannelId: chId,
                name: fullTitle,
                image: 'img/c1.jpg'
            }, true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        window.playHomeVodSearch = async function(targetTab, searchQuery) {
            const mode = targetTab === 'vod' ? 'vod' : 'movies';
            const q = String(searchQuery || '').trim();
            switchAppMode(mode, true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (!q) return;
            if (globalSmartSearchInput) globalSmartSearchInput.value = q;
            await executeSmartSearch(q);
            try {
                const endpoint = mode === 'movies'
                    ? `${API_BASE}/api/movies/shows?q=${encodeURIComponent(q)}&topicId=all_movies_combined`
                    : `${API_BASE}/api/series/shows?q=${encodeURIComponent(q)}`;
                const res = await fetch(endpoint);
                const data = await res.json();
                const shows = (data && Array.isArray(data.shows)) ? data.shows : [];
                if (shows.length > 0) {
                    openVodShowOrPlayMovie(shows[0], false);
                }
            } catch (e) {}
        };

        // =========================================================================
        // REAL DATA SYNC ENGINE FOR HOME LANDING SECTION (ربط الصفحة الرئيسية بالبيانات الحقيقية 100%)
        // Zero fake/mock data — pulls directly from /api/sport-matches, /api/movies/shows, /api/series/shows, /api/topics & /api/channels
        // =========================================================================
        let _homeHeroItems = [];
        let _homeHeroActiveIdx = 0;
        let _homeHeroInterval = null;

        function extractNormalizedMatch(m) {
            if (!m) return null;
            const rawChannels = Array.isArray(m.channels) && m.channels.length > 0
                ? m.channels
                : (m.channelId ? [{
                    channelId: m.channelId,
                    channelName: m.channelName || m.channelId.replace('live_tv_', '').toUpperCase(),
                    commentator: m.commentator || ''
                }] : []);
            const primaryCh = rawChannels[0] || { channelId: 'live_tv_beinsport1', channelName: m.channelName || 'البث المباشر للمباراة', commentator: m.commentator || '' };
            const t1 = String(m.homeTeam || m.firstTeam || (m.title ? m.title.split('x')[0] : 'الفريق الأول')).trim();
            const t2 = String(m.awayTeam || m.secondTeam || m.secondtTeam || (m.title && m.title.indexOf('x') !== -1 ? m.title.split('x')[1] : 'الفريق الثاني')).trim();
            const logo1Raw = m.homeLogo || m.firstTeamImage || m.team1_logo || 'img/c1.jpg';
            const logo2Raw = m.awayLogo || m.secondTeamImage || m.team2_logo || 'img/c2.jpg';
            const tour = String(m.competition || m.tournament || m.competitionName || 'مباريات اليوم').trim();
            const tourLogo = m.competitionLogo || (typeof window.resolveLeagueLogoUrl === 'function' ? window.resolveLeagueLogoUrl('', tour) : '');
            const rawStatusText = String(m.status365Text || m.statusText || '').trim();
            const isTrulyLive = Boolean(m.isLive365) || rawStatusText.includes('مباشر') || rawStatusText.includes('جارية') || rawStatusText.includes('الشوط');
            const isTrulyFinished = Boolean(m.isFinished365) || rawStatusText.includes('انتهت');
            const rawScore1 = m.homeScore !== undefined ? m.homeScore : m.firstTeamScore;
            const rawScore2 = m.awayScore !== undefined ? m.awayScore : m.secondTeamScore;
            const hasScores = rawScore1 !== null && rawScore1 !== undefined && rawScore1 !== '' && rawScore2 !== null && rawScore2 !== undefined && rawScore2 !== '';
            const timeStr = String(m.time || m.formattedTime || rawStatusText || 'اليوم').trim();
            const commentator = String(primaryCh.commentator || m.commentator || '').trim();
            return {
                raw: m,
                gameId: m.game365Id || m.gameId365 || m.gameId || 0,
                t1,
                t2,
                titleStr: `${t1} × ${t2}`,
                logo1Raw,
                logo2Raw,
                tour,
                tourLogo,
                isTrulyLive,
                isTrulyFinished,
                rawStatusText,
                hasScores,
                score1: hasScores ? rawScore1 : '-',
                score2: hasScores ? rawScore2 : '-',
                timeStr,
                chId: primaryCh.channelId || 'live_tv_beinsport1',
                chName: primaryCh.channelName || 'البث المباشر',
                commentator,
                allChannels: rawChannels
            };
        }

        window.openHomeMatchLineups = function(gameId, t1, t2, matchTitle, chId, chName) {
            if (typeof window.openMatchCenter365Modal === 'function') {
                window.openMatchCenter365Modal({
                    gameId: gameId || 0,
                    team1: t1 || '',
                    team2: t2 || '',
                    matchTitle: matchTitle || `${t1} × ${t2}`,
                    onWatchLive: () => {
                        window.playHomeMatch(chId || 'live_tv_beinsport1', matchTitle, chName || 'البث المباشر');
                    }
                });
            }
        };

        let _home11BouquetsLoaded = false;

        window.openHomeVodBouquet = function(topicId, isSeries) {
            const targetMode = isSeries ? 'vod' : 'movies';
            switchAppMode(targetMode, false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (isSeries) {
                loadVodLibrary(topicId);
            } else {
                loadMoviesLibrary(topicId);
            }
        };

        // =========================================================================
        // CONTINUE WATCHING ENGINE & HOME QUICK SEARCH ENGINE
        // =========================================================================
        const CONTINUE_WATCH_KEY = 'shabab_continue_watching_v2';
        let _lastCwProgressSaveTs = 0;

        window.recordContinueWatchingItem = function(entry) {
            if (!entry || !entry.key) return;
            try {
                let list = readLocalCache(CONTINUE_WATCH_KEY, []);
                if (!Array.isArray(list)) list = [];
                const existing = list.find(x => x && x.key === entry.key);
                if (existing && existing.progressPct > 20 && (!entry.progressPct || entry.progressPct <= 18)) {
                    entry.progressPct = existing.progressPct;
                    entry.resumeTimeSec = existing.resumeTimeSec || 0;
                }
                list = list.filter(x => x && x.key !== entry.key);
                entry.updatedAt = Date.now();
                list.unshift(entry);
                writeLocalCache(CONTINUE_WATCH_KEY, list.slice(0, 14));
                if (currentMode === 'home') {
                    window.renderHomeContinueWatchingRow();
                }
            } catch (e) {}
        };

        window.updateContinueWatchingVodProgress = function(pct, curSec) {
            const now = Date.now();
            if (now - _lastCwProgressSaveTs < 4000) return;
            _lastCwProgressSaveTs = now;
            try {
                let list = readLocalCache(CONTINUE_WATCH_KEY, []);
                if (!Array.isArray(list) || list.length === 0) return;
                const firstVod = list.find(x => x && (x.itemType === 'movie' || x.itemType === 'series'));
                if (firstVod) {
                    firstVod.progressPct = Math.min(98, Math.max(8, Math.round(pct)));
                    firstVod.resumeTimeSec = Math.floor(curSec || 0);
                    writeLocalCache(CONTINUE_WATCH_KEY, list);
                }
            } catch (e) {}
        };

        window.renderHomeContinueWatchingRow = function() {
            const sec = document.getElementById('homeContinueWatchingSection');
            const row = document.getElementById('homeContinueWatchingRow');
            if (!sec || !row) return;

            let list = readLocalCache(CONTINUE_WATCH_KEY, []);
            if (!Array.isArray(list)) list = [];

            if (list.length === 0) {
                sec.style.display = 'none';
                return;
            }

            sec.style.display = '';
            row.innerHTML = '';
            const frag = document.createDocumentFragment();

            list.forEach(item => {
                if (!item || !item.key) return;
                const titleStr = String(item.name || 'متابعة المشاهدة').trim();
                const posterInfo = resolveMediaLogo(item.image || '', 'img/c4.jpg', 260);
                const pct = Math.min(100, Math.max(12, Number(item.progressPct) || 25));

                const card = document.createElement('div');
                card.className = 'continue-watch-card';
                card.title = titleStr;
                card.innerHTML = `
                    <img alt="${escapeHtml(titleStr)}" class="cinema-poster-img" src="${escapeHtml(posterInfo.primary)}" data-backup-src="${escapeHtml(posterInfo.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">
                    <button type="button" class="continue-remove-item-btn" title="إزالة من السجل">✕</button>
                    <div class="continue-play-badge">
                        <div class="continue-play-circle">
                            <svg fill="currentColor" height="18" viewBox="0 0 24 24" width="18"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>
                        </div>
                    </div>
                    <div class="continue-progress-track">
                        <div class="continue-progress-fill" style="width:${pct}%;"></div>
                    </div>
                `;

                const removeBtn = card.querySelector('.continue-remove-item-btn');
                if (removeBtn) {
                    removeBtn.onclick = (e) => {
                        e.stopPropagation();
                        let current = readLocalCache(CONTINUE_WATCH_KEY, []);
                        current = (Array.isArray(current) ? current : []).filter(x => x && x.key !== item.key);
                        writeLocalCache(CONTINUE_WATCH_KEY, current);
                        window.renderHomeContinueWatchingRow();
                    };
                }

                card.onclick = () => {
                    if (item.itemType === 'tv' && item.payload) {
                        switchAppMode('tv', true);
                        playLiveChannelObject(item.payload, true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else if (item.payload) {
                        const isSeries = item.itemType === 'series';
                        switchAppMode(isSeries ? 'vod' : 'movies', true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        const resumeShow = Object.assign({}, item.payload, {
                            isMovie: !isSeries,
                            _savedProgressPct: item.progressPct,
                            _savedResumeTimeSec: item.resumeTimeSec || 0
                        });
                        openVodShowOrPlayMovie(resumeShow, false);
                        if (item.resumeTimeSec && item.resumeTimeSec > 10 && videoElement) {
                            const onMeta = () => {
                                try { videoElement.currentTime = item.resumeTimeSec; } catch (err) {}
                                videoElement.removeEventListener('loadedmetadata', onMeta);
                            };
                            videoElement.addEventListener('loadedmetadata', onMeta);
                        }
                    }
                };

                frag.appendChild(card);
            });

            row.appendChild(frag);
        };

        (function initHomeQuickControls() {
            const clearCwBtn = document.getElementById('homeClearContinueBtn');
            if (clearCwBtn) {
                clearCwBtn.addEventListener('click', () => {
                    writeLocalCache(CONTINUE_WATCH_KEY, []);
                    window.renderHomeContinueWatchingRow();
                });
            }

            const qInput = document.getElementById('homeQuickSearchInput');
            const qClear = document.getElementById('homeQuickSearchClearBtn');
            const instantSec = document.getElementById('homeInstantSearchSection');
            const instantRow = document.getElementById('homeInstantSearchRow');
            const instantTitle = document.getElementById('homeInstantSearchTitle');
            const closeInstantBtn = document.getElementById('homeCloseInstantSearchBtn');
            const filterBtns = document.querySelectorAll('#homeQuickFilterPills .home-filter-pill');
            let homeSearchTimer = null;
            let activeHomeFilter = 'all';

            function applyHomeSectionFilter(filterMode) {
                activeHomeFilter = filterMode || 'all';
                filterBtns.forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-home-filter') === activeHomeFilter);
                });

                const matchesSec = document.getElementById('homeMatchesSectionWrap');
                const channelsSec = document.getElementById('homeChannelsSectionWrap');
                const vodRowsContainer = document.getElementById('home11VodBouquetsRowsContainer');

                if (activeHomeFilter === 'all') {
                    if (matchesSec) matchesSec.style.display = '';
                    if (channelsSec) channelsSec.style.display = '';
                    if (vodRowsContainer) {
                        vodRowsContainer.style.display = 'flex';
                        vodRowsContainer.querySelectorAll('section.section-wrap').forEach(s => { s.style.display = ''; });
                    }
                } else if (activeHomeFilter === 'tv') {
                    if (matchesSec) matchesSec.style.display = 'none';
                    if (channelsSec) channelsSec.style.display = '';
                    if (vodRowsContainer) vodRowsContainer.style.display = 'none';
                } else if (activeHomeFilter === 'matches') {
                    if (matchesSec) matchesSec.style.display = '';
                    if (channelsSec) channelsSec.style.display = 'none';
                    if (vodRowsContainer) vodRowsContainer.style.display = 'none';
                } else if (activeHomeFilter === 'movies' || activeHomeFilter === 'vod') {
                    if (matchesSec) matchesSec.style.display = 'none';
                    if (channelsSec) channelsSec.style.display = 'none';
                    if (vodRowsContainer) {
                        vodRowsContainer.style.display = 'flex';
                        vodRowsContainer.querySelectorAll('section.section-wrap').forEach(s => {
                            const secType = s.getAttribute('data-bouquet-type');
                            s.style.display = (!secType || secType === activeHomeFilter) ? '' : 'none';
                        });
                    }
                }
            }

            filterBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    const f = btn.getAttribute('data-home-filter') || 'all';
                    applyHomeSectionFilter(f);
                    if (qInput && qInput.value.trim().length >= 2) {
                        runHomeInstantSearch(qInput.value.trim());
                    }
                });
            });

            async function runHomeInstantSearch(query) {
                const q = String(query || '').trim();
                if (!q || q.length < 2) {
                    if (instantSec) instantSec.style.display = 'none';
                    if (qClear) qClear.style.display = 'none';
                    return;
                }
                if (qClear) qClear.style.display = 'inline-block';
                if (instantSec) instantSec.style.display = '';
                if (instantTitle) instantTitle.textContent = `نتائج البحث السريع: "${q}"`;
                if (instantRow) {
                    instantRow.innerHTML = `<div style="padding:20px;color:#94a3b8;font-weight:800;font-size:13px;">⏳ جاري البحث الفوري في القنوات والأفلام والمسلسلات...</div>`;
                }

                try {
                    const [chRes, movRes, serRes] = await Promise.all([
                        fetch(`${API_BASE}/api/search-channels?q=${encodeURIComponent(q)}`).then(r => r.json()).catch(() => null),
                        fetch(`${API_BASE}/api/movies/shows?q=${encodeURIComponent(q)}&topicId=all_movies_combined`).then(r => r.json()).catch(() => null),
                        fetch(`${API_BASE}/api/series/shows?q=${encodeURIComponent(q)}`).then(r => r.json()).catch(() => null)
                    ]);

                    const channels = (chRes && Array.isArray(chRes.channels)) ? chRes.channels.slice(0, 8) : [];
                    const movies = (movRes && Array.isArray(movRes.shows)) ? movRes.shows.slice(0, 10) : [];
                    const series = (serRes && Array.isArray(serRes.shows)) ? serRes.shows.slice(0, 10) : [];

                    if (!instantRow) return;
                    instantRow.innerHTML = '';
                    const frag = document.createDocumentFragment();

                    if (activeHomeFilter === 'all' || activeHomeFilter === 'tv') {
                        channels.forEach(ch => {
                            const chName = String(ch.name || ch.title || 'قناة مباشرة').trim();
                            const logoInfo = resolveMediaLogo(ch.image || ch.img_url || ch.logo || '', 'img/c1.jpg', 120, chName);
                            const card = document.createElement('div');
                            card.className = 'fast-ch-card';
                            card.innerHTML = `
                                <span class="fast-ch-live-pill"><span class="live-blink-dot" style="width:5px;height:5px;"></span>LIVE</span>
                                <div class="fast-ch-logo-wrap">
                                    <img src="${escapeHtml(logoInfo.primary)}" data-backup-src="${escapeHtml(logoInfo.backup)}" referrerpolicy="no-referrer" alt="${escapeHtml(chName)}" loading="lazy" onerror="window._handleLogoErr(this);">
                                </div>
                                <span class="fast-ch-name" title="${escapeHtml(chName)}">${escapeHtml(chName)}</span>
                                <span class="fast-ch-badge">قناة مباشرة</span>
                            `;
                            card.onclick = () => {
                                switchAppMode('tv', true);
                                playLiveChannelObject(ch, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            };
                            frag.appendChild(card);
                        });
                    }

                    if (activeHomeFilter === 'all' || activeHomeFilter === 'movies') {
                        movies.forEach(item => {
                            const titleStr = String(item.name || item.title || 'فيلم').trim();
                            const posterInfo = resolveMediaLogo(item.image || item.poster || '', 'img/c4.jpg', 260);
                            const card = document.createElement('div');
                            card.className = 'cinema-poster-card';
                            card.title = titleStr;
                            card.innerHTML = `<img alt="${escapeHtml(titleStr)}" class="cinema-poster-img" src="${escapeHtml(posterInfo.primary)}" data-backup-src="${escapeHtml(posterInfo.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">`;
                            card.onclick = () => {
                                switchAppMode('movies', true, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: true }), false);
                            };
                            frag.appendChild(card);
                        });
                    }

                    if (activeHomeFilter === 'all' || activeHomeFilter === 'vod') {
                        series.forEach(item => {
                            const titleStr = String(item.name || item.title || 'مسلسل').trim();
                            const posterInfo = resolveMediaLogo(item.image || item.poster || '', 'img/c4.jpg', 260);
                            const card = document.createElement('div');
                            card.className = 'cinema-poster-card';
                            card.title = titleStr;
                            card.innerHTML = `<img alt="${escapeHtml(titleStr)}" class="cinema-poster-img" src="${escapeHtml(posterInfo.primary)}" data-backup-src="${escapeHtml(posterInfo.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">`;
                            card.onclick = () => {
                                switchAppMode('vod', true, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: false }), false);
                            };
                            frag.appendChild(card);
                        });
                    }

                    if (!frag.childNodes.length) {
                        instantRow.innerHTML = `<div style="padding:20px;color:#94a3b8;font-weight:800;font-size:13px;">لم يتم العثور على نتائج مطابقة لـ "${escapeHtml(q)}"</div>`;
                    } else {
                        instantRow.appendChild(frag);
                    }
                } catch (e) {
                    if (instantRow) {
                        instantRow.innerHTML = `<div style="padding:20px;color:#f87171;font-weight:800;font-size:13px;">تعذر إتمام البحث السريع حالياً.</div>`;
                    }
                }
            }

            if (qInput) {
                qInput.addEventListener('input', (e) => {
                    const val = String(e.target.value || '').trim();
                    if (homeSearchTimer) clearTimeout(homeSearchTimer);
                    if (val.length < 2) {
                        if (instantSec) instantSec.style.display = 'none';
                        if (qClear) qClear.style.display = 'none';
                        return;
                    }
                    homeSearchTimer = setTimeout(() => {
                        runHomeInstantSearch(val);
                    }, 300);
                });
            }

            if (qClear) {
                qClear.addEventListener('click', () => {
                    if (qInput) qInput.value = '';
                    qClear.style.display = 'none';
                    if (instantSec) instantSec.style.display = 'none';
                });
            }

            if (closeInstantBtn) {
                closeInstantBtn.addEventListener('click', () => {
                    if (instantSec) instantSec.style.display = 'none';
                });
            }

            // =================================================================
            // FULL-SCREEN GLASSMORPHIC SEARCH OVERLAY & LIVE SUGGESTIONS ENGINE
            // =================================================================
            const glassOverlay = document.getElementById('samiGlassSearchOverlay');
            const glassOpenBtn = document.getElementById('samiHeaderSearchBtn');
            const glassCloseBtn = document.getElementById('samiGlassSearchCloseBtn');
            const glassInput = document.getElementById('samiGlassSearchInput');
            const glassClearBtn = document.getElementById('samiGlassSearchClear');
            const glassList = document.getElementById('samiGlassSuggestionsList');
            const glassTitle = document.getElementById('samiGlassSuggestionsTitle');
            const glassCount = document.getElementById('samiGlassSuggestionsCount');
            const glassFilterChips = document.querySelectorAll('#samiGlassFilterPills .sami-glass-filter-chip');
            const glassTagBtns = document.querySelectorAll('#samiGlassQuickTags .sami-glass-tag-btn');

            let activeGlassFilter = 'all';
            let glassSearchTimer = null;
            let glassSearchReqId = 0;

            function highlightMatchText(text, query) {
                const safeText = escapeHtml(String(text || ''));
                const cleanQ = String(query || '').trim();
                if (!cleanQ) return safeText;
                try {
                    const escapedQ = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const regex = new RegExp(`(${escapedQ})`, 'gi');
                    return safeText.replace(regex, '<mark class="sami-hl">$1</mark>');
                } catch (e) {
                    return safeText;
                }
            }

            function collectLocalCachedPool() {
                const pool = { channels: [], matches: [], movies: [], series: [] };
                const seenCh = new Set();
                if (Array.isArray(CHANNELS_DATA)) {
                    CHANNELS_DATA.forEach(ch => {
                        const id = String(ch.apiChannelId || ch.id || '');
                        if (id && !seenCh.has(id)) {
                            seenCh.add(id);
                            pool.channels.push(ch);
                        }
                    });
                }
                try {
                    const recentCh = readLocalCache(CACHE_KEYS.RECENT_CHANNELS, []);
                    if (Array.isArray(recentCh)) {
                        recentCh.forEach(ch => {
                            const id = String(ch.apiChannelId || ch.id || '');
                            if (id && !seenCh.has(id)) {
                                seenCh.add(id);
                                pool.channels.push(ch);
                            }
                        });
                    }
                } catch (e) {}

                try {
                    const cachedMatches = readLocalCache(CACHE_KEYS.MATCHES, []);
                    if (Array.isArray(cachedMatches)) {
                        pool.matches = cachedMatches.map(extractNormalizedMatch).filter(Boolean);
                    }
                } catch (e) {}

                const seenMov = new Set();
                const seenSer = new Set();
                try {
                    Object.keys(localStorage).forEach(k => {
                        if (k.indexOf('shabab_home_11b_m_') === 0) {
                            const arr = readLocalCache(k, []);
                            if (Array.isArray(arr)) {
                                arr.forEach(item => {
                                    const nm = String(item && (item.name || item.title) || '').trim();
                                    if (nm && !seenMov.has(nm)) {
                                        seenMov.add(nm);
                                        pool.movies.push(item);
                                    }
                                });
                            }
                        } else if (k.indexOf('shabab_home_11b_s_') === 0 || k.indexOf(CACHE_KEYS.VOD_SHOWS_PREFIX) === 0) {
                            const arr = readLocalCache(k, []);
                            if (Array.isArray(arr)) {
                                arr.forEach(item => {
                                    const nm = String(item && (item.name || item.title) || '').trim();
                                    if (nm && !seenSer.has(nm)) {
                                        seenSer.add(nm);
                                        pool.series.push(item);
                                    }
                                });
                            }
                        }
                    });
                } catch (e) {}
                return pool;
            }

            function createSuggestionRow(opts) {
                const row = document.createElement('div');
                row.className = 'sami-suggest-row';
                const logoInfo = resolveMediaLogo(opts.image || '', opts.fallbackImg || 'img/c1.jpg', opts.isSquare ? 100 : 180);
                row.innerHTML = `
                    <div class="sami-suggest-thumb ${opts.isSquare ? 'is-square' : ''}">
                        <img src="${escapeHtml(logoInfo.primary)}" data-backup-src="${escapeHtml(logoInfo.backup)}" referrerpolicy="no-referrer" alt="${escapeHtml(opts.title)}" loading="lazy" onerror="window._handleLogoErr(this);">
                    </div>
                    <div class="sami-suggest-info">
                        <div class="sami-suggest-title">${highlightMatchText(opts.title, opts.query)}</div>
                        <div class="sami-suggest-sub">${escapeHtml(opts.sub || '')}</div>
                    </div>
                    <span class="sami-suggest-badge ${opts.badgeClass}">${escapeHtml(opts.badgeText)}</span>
                `;
                row.addEventListener('click', () => {
                    closeGlassSearchModal();
                    if (typeof opts.onSelect === 'function') {
                        opts.onSelect();
                    }
                });
                return row;
            }

            function renderDefaultGlassSuggestions() {
                if (!glassList) return;
                const pool = collectLocalCachedPool();
                glassList.innerHTML = '';
                const frag = document.createDocumentFragment();
                let count = 0;

                if (activeGlassFilter === 'all' || activeGlassFilter === 'matches') {
                    pool.matches.slice(0, activeGlassFilter === 'matches' ? 10 : 3).forEach(m => {
                        count++;
                        frag.appendChild(createSuggestionRow({
                            title: m.titleStr,
                            sub: `${m.tour} • ${m.chName} • ${m.isTrulyLive ? 'مباشر الآن' : m.timeStr}`,
                            image: m.logo1Raw || 'img/c1.jpg',
                            fallbackImg: 'img/c1.jpg',
                            isSquare: true,
                            badgeClass: 'type-match',
                            badgeText: 'مباراة',
                            query: '',
                            onSelect: () => window.playHomeMatch(m.chId, m.titleStr, m.chName)
                        }));
                    });
                }

                if (activeGlassFilter === 'all' || activeGlassFilter === 'tv') {
                    pool.channels.slice(0, activeGlassFilter === 'tv' ? 12 : 5).forEach(ch => {
                        count++;
                        const chName = String(ch.name || ch.title || 'قناة مباشرة').trim();
                        frag.appendChild(createSuggestionRow({
                            title: chName,
                            sub: ch.badge || ch.res || 'بث حي فائق السرعة • 4K / FHD',
                            image: ch.image || ch.logo || 'img/c1.jpg',
                            fallbackImg: 'img/c1.jpg',
                            isSquare: true,
                            badgeClass: 'type-tv',
                            badgeText: 'قناة',
                            query: '',
                            onSelect: () => {
                                switchAppMode('tv', true);
                                playLiveChannelObject(ch, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                        }));
                    });
                }

                if (activeGlassFilter === 'all' || activeGlassFilter === 'movies') {
                    pool.movies.slice(0, activeGlassFilter === 'movies' ? 12 : 5).forEach(item => {
                        count++;
                        const titleStr = String(item.name || item.title || 'فيلم').trim();
                        frag.appendChild(createSuggestionRow({
                            title: titleStr,
                            sub: 'سينما SAMI PLUS+ • مشاهدة فورية عالية الدقة',
                            image: item.image || item.poster || 'img/c4.jpg',
                            fallbackImg: 'img/c4.jpg',
                            isSquare: false,
                            badgeClass: 'type-movie',
                            badgeText: 'فيلم',
                            query: '',
                            onSelect: () => {
                                switchAppMode('movies', true, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: true }), false);
                            }
                        }));
                    });
                }

                if (activeGlassFilter === 'all' || activeGlassFilter === 'vod') {
                    pool.series.slice(0, activeGlassFilter === 'vod' ? 12 : 5).forEach(item => {
                        count++;
                        const titleStr = String(item.name || item.title || 'مسلسل').trim();
                        frag.appendChild(createSuggestionRow({
                            title: titleStr,
                            sub: 'مكتبة المسلسلات • جميع الحلقات متاحة',
                            image: item.image || item.poster || 'img/c4.jpg',
                            fallbackImg: 'img/c4.jpg',
                            isSquare: false,
                            badgeClass: 'type-series',
                            badgeText: 'مسلسل',
                            query: '',
                            onSelect: () => {
                                switchAppMode('vod', true, true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: false }), false);
                            }
                        }));
                    });
                }

                if (glassTitle) glassTitle.textContent = 'اقتراحات سريعة متاحة الآن';
                if (glassCount) glassCount.textContent = count > 0 ? `${count} اقتراح` : '';
                glassList.appendChild(frag);
            }

            async function runGlassLiveAutocomplete(rawQuery) {
                const q = String(rawQuery || '').trim();
                const qLower = q.toLowerCase();
                if (!q) {
                    if (glassClearBtn) glassClearBtn.style.display = 'none';
                    renderDefaultGlassSuggestions();
                    return;
                }
                if (glassClearBtn) glassClearBtn.style.display = 'inline-flex';
                if (glassTitle) glassTitle.textContent = `اقتراحات البحث المباشر لـ "${q}"`;

                // 1. Instant 0ms Local Filter
                const pool = collectLocalCachedPool();
                const localCh = pool.channels.filter(c => String(c.name || c.title || '').toLowerCase().indexOf(qLower) !== -1);
                const localMatches = pool.matches.filter(m => String(m.titleStr || m.tour || m.chName || '').toLowerCase().indexOf(qLower) !== -1);
                const localMov = pool.movies.filter(m => String(m.name || m.title || '').toLowerCase().indexOf(qLower) !== -1);
                const localSer = pool.series.filter(s => String(s.name || s.title || '').toLowerCase().indexOf(qLower) !== -1);

                function renderCombinedSuggestions(channelsArr, matchesArr, moviesArr, seriesArr, isSearchingServer) {
                    if (!glassList) return;
                    glassList.innerHTML = '';
                    const frag = document.createDocumentFragment();
                    let total = 0;

                    if (activeGlassFilter === 'all' || activeGlassFilter === 'matches') {
                        matchesArr.slice(0, 6).forEach(m => {
                            total++;
                            frag.appendChild(createSuggestionRow({
                                title: m.titleStr,
                                sub: `${m.tour} • ${m.chName}`,
                                image: m.logo1Raw || 'img/c1.jpg',
                                fallbackImg: 'img/c1.jpg',
                                isSquare: true,
                                badgeClass: 'type-match',
                                badgeText: 'مباراة',
                                query: q,
                                onSelect: () => window.playHomeMatch(m.chId, m.titleStr, m.chName)
                            }));
                        });
                    }

                    if (activeGlassFilter === 'all' || activeGlassFilter === 'tv') {
                        channelsArr.slice(0, 10).forEach(ch => {
                            total++;
                            const chName = String(ch.name || ch.title || 'قناة مباشرة').trim();
                            frag.appendChild(createSuggestionRow({
                                title: chName,
                                sub: ch.badge || ch.res || 'بث مباشر فائق السرعة',
                                image: ch.image || ch.img_url || ch.logo || 'img/c1.jpg',
                                fallbackImg: 'img/c1.jpg',
                                isSquare: true,
                                badgeClass: 'type-tv',
                                badgeText: 'قناة',
                                query: q,
                                onSelect: () => {
                                    switchAppMode('tv', true);
                                    playLiveChannelObject(ch, true);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }
                            }));
                        });
                    }

                    if (activeGlassFilter === 'all' || activeGlassFilter === 'movies') {
                        moviesArr.slice(0, 12).forEach(item => {
                            total++;
                            const titleStr = String(item.name || item.title || 'فيلم').trim();
                            frag.appendChild(createSuggestionRow({
                                title: titleStr,
                                sub: 'فيلم سينمائي • تشغيل فوري',
                                image: item.image || item.poster || 'img/c4.jpg',
                                fallbackImg: 'img/c4.jpg',
                                isSquare: false,
                                badgeClass: 'type-movie',
                                badgeText: 'فيلم',
                                query: q,
                                onSelect: () => {
                                    switchAppMode('movies', true, true);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                    openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: true }), false);
                                }
                            }));
                        });
                    }

                    if (activeGlassFilter === 'all' || activeGlassFilter === 'vod') {
                        seriesArr.slice(0, 12).forEach(item => {
                            total++;
                            const titleStr = String(item.name || item.title || 'مسلسل').trim();
                            frag.appendChild(createSuggestionRow({
                                title: titleStr,
                                sub: 'مسلسل • استعراض الحلقات',
                                image: item.image || item.poster || 'img/c4.jpg',
                                fallbackImg: 'img/c4.jpg',
                                isSquare: false,
                                badgeClass: 'type-series',
                                badgeText: 'مسلسل',
                                query: q,
                                onSelect: () => {
                                    switchAppMode('vod', true, true);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                    openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: false }), false);
                                }
                            }));
                        });
                    }

                    if (glassCount) {
                        glassCount.textContent = isSearchingServer ? 'جاري جلب المزيد...' : `${total} نتيجة`;
                    }

                    if (total === 0) {
                        glassList.innerHTML = `<div style="padding:28px 16px;text-align:center;color:#94a3b8;font-weight:800;font-size:13px;">${isSearchingServer ? 'جاري البحث في السيرفر عن "' + escapeHtml(q) + '"...' : 'لم يتم العثور على نتائج مطابقة لـ "' + escapeHtml(q) + '"'}</div>`;
                    } else {
                        glassList.appendChild(frag);
                    }
                }

                renderCombinedSuggestions(localCh, localMatches, localMov, localSer, true);

                // 2. Live Server Search (Debounced)
                const myReqId = ++glassSearchReqId;
                if (glassSearchTimer) clearTimeout(glassSearchTimer);
                glassSearchTimer = setTimeout(async () => {
                    try {
                        const [chRes, movRes, serRes] = await Promise.all([
                            fetch(`${API_BASE}/api/search-channels?q=${encodeURIComponent(q)}`).then(r => r.json()).catch(() => null),
                            fetch(`${API_BASE}/api/movies/shows?q=${encodeURIComponent(q)}&topicId=all_movies_combined`).then(r => r.json()).catch(() => null),
                            fetch(`${API_BASE}/api/series/shows?q=${encodeURIComponent(q)}`).then(r => r.json()).catch(() => null)
                        ]);
                        if (myReqId !== glassSearchReqId) return;

                        const apiCh = (chRes && Array.isArray(chRes.channels)) ? chRes.channels : [];
                        const apiMov = (movRes && Array.isArray(movRes.shows)) ? movRes.shows : [];
                        const apiSer = (serRes && Array.isArray(serRes.shows)) ? serRes.shows : [];

                        // Merge unique results
                        const mergedCh = [...localCh];
                        const seenChNames = new Set(localCh.map(c => String(c.name || c.title || '').trim()));
                        apiCh.forEach(c => {
                            const nm = String(c.name || c.title || '').trim();
                            if (nm && !seenChNames.has(nm)) {
                                seenChNames.add(nm);
                                mergedCh.push(c);
                            }
                        });

                        const mergedMov = [...localMov];
                        const seenMovNames = new Set(localMov.map(m => String(m.name || m.title || '').trim()));
                        apiMov.forEach(m => {
                            const nm = String(m.name || m.title || '').trim();
                            if (nm && !seenMovNames.has(nm)) {
                                seenMovNames.add(nm);
                                mergedMov.push(m);
                            }
                        });

                        const mergedSer = [...localSer];
                        const seenSerNames = new Set(localSer.map(s => String(s.name || s.title || '').trim()));
                        apiSer.forEach(s => {
                            const nm = String(s.name || s.title || '').trim();
                            if (nm && !seenSerNames.has(nm)) {
                                seenSerNames.add(nm);
                                mergedSer.push(s);
                            }
                        });

                        renderCombinedSuggestions(mergedCh, localMatches, mergedMov, mergedSer, false);
                    } catch (err) {
                        if (myReqId === glassSearchReqId) {
                            renderCombinedSuggestions(localCh, localMatches, localMov, localSer, false);
                        }
                    }
                }, 200);
            }

            function openGlassSearchModal() {
                if (!glassOverlay) return;
                glassOverlay.classList.add('open');
                glassOverlay.setAttribute('aria-hidden', 'false');
                if (glassInput) {
                    if (!glassInput.value.trim()) {
                        renderDefaultGlassSuggestions();
                    } else {
                        runGlassLiveAutocomplete(glassInput.value);
                    }
                    setTimeout(() => {
                        try { glassInput.focus(); } catch (e) {}
                    }, 80);
                }
            }

            function closeGlassSearchModal() {
                if (!glassOverlay) return;
                glassOverlay.classList.remove('open');
                glassOverlay.setAttribute('aria-hidden', 'true');
                if (glassInput) glassInput.blur();
            }

            if (glassOpenBtn) {
                glassOpenBtn.addEventListener('click', openGlassSearchModal);
            }
            if (glassCloseBtn) {
                glassCloseBtn.addEventListener('click', closeGlassSearchModal);
            }
            if (glassOverlay) {
                glassOverlay.addEventListener('click', (e) => {
                    if (e.target === glassOverlay) {
                        closeGlassSearchModal();
                    }
                });
            }
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && glassOverlay && glassOverlay.classList.contains('open')) {
                    closeGlassSearchModal();
                }
            });

            if (glassInput) {
                glassInput.addEventListener('input', (e) => {
                    runGlassLiveAutocomplete(e.target.value);
                });
            }

            if (glassClearBtn) {
                glassClearBtn.addEventListener('click', () => {
                    if (glassInput) {
                        glassInput.value = '';
                        glassInput.focus();
                    }
                    runGlassLiveAutocomplete('');
                });
            }

            glassFilterChips.forEach(chip => {
                chip.addEventListener('click', () => {
                    activeGlassFilter = chip.getAttribute('data-glass-filter') || 'all';
                    glassFilterChips.forEach(c => c.classList.toggle('active', c === chip));
                    if (glassInput && glassInput.value.trim()) {
                        runGlassLiveAutocomplete(glassInput.value);
                    } else {
                        renderDefaultGlassSuggestions();
                    }
                });
            });

            glassTagBtns.forEach(tagBtn => {
                tagBtn.addEventListener('click', () => {
                    const tagVal = tagBtn.getAttribute('data-tag') || '';
                    if (glassInput) {
                        glassInput.value = tagVal;
                        glassInput.focus();
                    }
                    runGlassLiveAutocomplete(tagVal);
                });
            });
        })();

        async function populateHomeWithRealData(onlyMatchesRefresh) {
            if (typeof window.renderHomeContinueWatchingRow === 'function') {
                window.renderHomeContinueWatchingRow();
            }
            // Instant 0ms render from local cache if available (Matches + Channels)
            try {
                const cachedMatches = readLocalCache(CACHE_KEYS.MATCHES, null);
                if (Array.isArray(cachedMatches) && cachedMatches.length > 0) {
                    renderRealHomeMatchesRow(cachedMatches);
                    setupRealHomeHeroCarousel(cachedMatches);
                }
            } catch (e) {}

            if (!onlyMatchesRefresh) {
                try {
                    const cachedHomeCh = readLocalCache('shabab_home_channels_v3', null);
                    if (Array.isArray(cachedHomeCh) && cachedHomeCh.length > 0) {
                        renderRealHomeChannelsRow(cachedHomeCh, false);
                    } else if (Array.isArray(CHANNELS_DATA) && CHANNELS_DATA.length > 0) {
                        renderRealHomeChannelsRow(CHANNELS_DATA, false);
                    }
                } catch (e) {}

                // Start 11 Real Bouquets of Movies & Series immediately in parallel (do not wait for matches)
                populateHome11VodBouquets([]);
            }

            // 1. Fetch Real Matches for Home Row and Hero Spotlight (in parallel with Channels & VOD)
            const matchesTask = (async () => {
                let fetchedMatches = [];
                try {
                    const matchesRes = await fetch(`${API_BASE}/api/sport-matches?_t=${Date.now()}`);
                    const matchesData = await matchesRes.json();
                    fetchedMatches = (matchesData && Array.isArray(matchesData.matches)) ? matchesData.matches : [];
                    if (fetchedMatches.length > 0) {
                        writeLocalCache(CACHE_KEYS.MATCHES, fetchedMatches);
                        renderRealHomeMatchesRow(fetchedMatches);
                        setupRealHomeHeroCarousel(fetchedMatches);
                    } else {
                        const container = document.getElementById('homeMatchesRow');
                        if (container) {
                            container.innerHTML = `<div class="mini-match-card" style="display:flex;align-items:center;justify-content:center;min-height:130px;color:#94a3b8;font-weight:800;font-size:13px;">لا توجد مباريات مجدولة في هذه اللحظة</div>`;
                        }
                    }
                } catch (err) {
                    console.warn('Real matches sync error:', err.message);
                }
                return fetchedMatches;
            })();

            if (onlyMatchesRefresh && _home11BouquetsLoaded) {
                await matchesTask;
                return;
            }

            // 3. Fetch Real Channels for Top Live Channels Row in parallel (Combines CHANNELS_DATA + Live TV Topics with Infinite Scroll)
            const channelsTask = (async () => {
                try {
                    const combinedChannels = [];
                    const seenIds = new Set();
                    if (Array.isArray(CHANNELS_DATA)) {
                        CHANNELS_DATA.forEach(ch => {
                            if (ch && ch.id && !seenIds.has(String(ch.id))) {
                                seenIds.add(String(ch.id));
                                if (ch.apiChannelId) seenIds.add(String(ch.apiChannelId));
                                combinedChannels.push(ch);
                            }
                        });
                    }
                    let topicsList = readLocalCache(CACHE_KEYS.TV_TOPICS, []);
                    try {
                        const topicsRes = await fetch(`${API_BASE}/api/topics?type=tv`);
                        const topicsData = await topicsRes.json();
                        if (topicsData && Array.isArray(topicsData.topics) && topicsData.topics.length > 0) {
                            topicsList = topicsData.topics;
                            writeLocalCache(CACHE_KEYS.TV_TOPICS, topicsList);
                        }
                    } catch (e) {}

                    let nextTvTopicIdx = 0;
                    if (topicsList.length > 0) {
                        const homeAllChannelsLink = document.getElementById('homeAllChannelsLink');
                        if (homeAllChannelsLink) {
                            homeAllChannelsLink.textContent = `كل باقات التلفزيون (${topicsList.length}) ◂`;
                        }
                        // Load first 2 TV bouquets in parallel so the strip is rich right away
                        const initialTopics = topicsList.slice(0, 2);
                        nextTvTopicIdx = initialTopics.length;
                        const topicResponses = await Promise.all(
                            initialTopics.map(t =>
                                t && t.id
                                    ? fetch(`${API_BASE}/api/channels?topicId=${encodeURIComponent(t.id)}&type=tv`)
                                          .then(r => r.json())
                                          .catch(() => null)
                                    : Promise.resolve(null)
                            )
                        );
                        topicResponses.forEach(chData => {
                            const apiChannels = (chData && Array.isArray(chData.channels)) ? chData.channels : [];
                            apiChannels.forEach(ch => {
                                const cid = String(ch.id || ch.apiChannelId || '');
                                if (cid && !seenIds.has(cid)) {
                                    seenIds.add(cid);
                                    combinedChannels.push(ch);
                                }
                            });
                        });
                    }
                    if (combinedChannels.length > 0) {
                        writeLocalCache('shabab_home_channels_v3', combinedChannels.slice(0, 60));
                        renderRealHomeChannelsRow(combinedChannels, false);
                    }

                    // Infinite horizontal scroll for #homeChannelsRow to load remaining TV bouquets as user drags
                    const chRowEl = document.getElementById('homeChannelsRow');
                    if (chRowEl && topicsList.length > nextTvTopicIdx && !chRowEl._infiniteChBound) {
                        chRowEl._infiniteChBound = true;
                        let loadingMoreCh = false;
                        chRowEl.addEventListener('scroll', async () => {
                            if (loadingMoreCh || nextTvTopicIdx >= topicsList.length) return;
                            const lastCard = chRowEl.lastElementChild;
                            if (!lastCard) return;
                            const rowRect = chRowEl.getBoundingClientRect();
                            const lastRect = lastCard.getBoundingClientRect();
                            if (rowRect.left - lastRect.right < 600) {
                                loadingMoreCh = true;
                                const nextTopic = topicsList[nextTvTopicIdx++];
                                if (nextTopic && nextTopic.id) {
                                    try {
                                        const chRes = await fetch(`${API_BASE}/api/channels?topicId=${encodeURIComponent(nextTopic.id)}&type=tv`);
                                        const chData = await chRes.json();
                                        const moreCh = [];
                                        ((chData && Array.isArray(chData.channels)) ? chData.channels : []).forEach(ch => {
                                            const cid = String(ch.id || ch.apiChannelId || '');
                                            if (cid && !seenIds.has(cid)) {
                                                seenIds.add(cid);
                                                combinedChannels.push(ch);
                                                moreCh.push(ch);
                                            }
                                        });
                                        if (moreCh.length > 0) {
                                            renderRealHomeChannelsRow(moreCh, true);
                                        }
                                    } catch (e) {}
                                }
                                loadingMoreCh = false;
                            }
                        }, { passive: true });
                    }
                } catch (err) {
                    console.warn('Real channels sync error:', err.message);
                }
            })();

            await Promise.all([matchesTask, channelsTask]);
        }

        async function populateHome11VodBouquets(fetchedMatches) {
            const rowsContainer = document.getElementById('home11VodBouquetsRowsContainer');
            if (!rowsContainer) return;

            let movieTopics = readLocalCache(CACHE_KEYS.MOVIE_TOPICS, []);
            let seriesTopics = readLocalCache(CACHE_KEYS.VOD_TOPICS, []);

            if ((!Array.isArray(movieTopics) || movieTopics.length === 0) || (!Array.isArray(seriesTopics) || seriesTopics.length === 0)) {
                try {
                    const [mRes, sRes] = await Promise.all([
                        fetch(`${API_BASE}/api/movies/topics`).then(r => r.json()).catch(() => null),
                        fetch(`${API_BASE}/api/series/topics`).then(r => r.json()).catch(() => null)
                    ]);
                    if (mRes && Array.isArray(mRes.topics) && mRes.topics.length > 0) {
                        movieTopics = mRes.topics;
                        moviesTopicsCache = movieTopics;
                        writeLocalCache(CACHE_KEYS.MOVIE_TOPICS, movieTopics);
                    }
                    if (sRes && Array.isArray(sRes.topics) && sRes.topics.length > 0) {
                        seriesTopics = sRes.topics.filter(t => t && t.id !== 'sports_highlights');
                        vodTopicsCache = seriesTopics;
                        writeLocalCache(CACHE_KEYS.VOD_TOPICS, seriesTopics);
                    }
                } catch (e) {}
            } else {
                moviesTopicsCache = movieTopics;
                vodTopicsCache = seriesTopics;
                // Refresh topics silently in background for next visit
                Promise.all([
                    fetch(`${API_BASE}/api/movies/topics`).then(r => r.json()).catch(() => null),
                    fetch(`${API_BASE}/api/series/topics`).then(r => r.json()).catch(() => null)
                ]).then(([mRes, sRes]) => {
                    if (mRes && Array.isArray(mRes.topics) && mRes.topics.length > 0) {
                        moviesTopicsCache = mRes.topics;
                        writeLocalCache(CACHE_KEYS.MOVIE_TOPICS, mRes.topics);
                    }
                    if (sRes && Array.isArray(sRes.topics) && sRes.topics.length > 0) {
                        const st = sRes.topics.filter(t => t && t.id !== 'sports_highlights');
                        vodTopicsCache = st;
                        writeLocalCache(CACHE_KEYS.VOD_TOPICS, st);
                    }
                }).catch(() => {});
            }

            const enrichedMovies = (Array.isArray(movieTopics) ? movieTopics : [])
                .filter(t => t && t.id !== 'source1_all_movies' && t.id !== 'mtv_cat_vod_all')
                .map((t, idx) => {
                    const info = classifyMovieTopic(t);
                    info.origIdx = idx;
                    info.isSeries = false;
                    return info;
                })
                .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.origIdx - b.origIdx));

            const enrichedSeries = (Array.isArray(seriesTopics) ? seriesTopics : [])
                .filter(t => t && t.id !== 'sports_highlights' && t.id !== 'source1_all_series' && t.id !== 'mtv_cat_series_all' && !String(t.name || '').includes('رمضان') && !String(t.id || '').toLowerCase().includes('ramadan'))
                .map((t, idx) => {
                    const info = classifySeriesTopic(t);
                    info.origIdx = idx;
                    info.isSeries = true;
                    return info;
                })
                .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.origIdx - b.origIdx));

            // Interleave Movie Bouquets and Series Bouquets to build 11 distinct Bouquets
            const selected11 = [];
            const usedIds = new Set();
            let mIdx = 0;
            let sIdx = 0;
            while (selected11.length < 11 && (mIdx < enrichedMovies.length || sIdx < enrichedSeries.length)) {
                if (mIdx < enrichedMovies.length) {
                    const mb = enrichedMovies[mIdx++];
                    const key = `m_${mb.id}`;
                    if (!usedIds.has(key)) {
                        usedIds.add(key);
                        selected11.push(mb);
                    }
                }
                if (selected11.length < 11 && sIdx < enrichedSeries.length) {
                    const sb = enrichedSeries[sIdx++];
                    const key = `s_${sb.id}`;
                    if (!usedIds.has(key)) {
                        usedIds.add(key);
                        selected11.push(sb);
                    }
                }
            }

            if (selected11.length === 0) return;
            _home11BouquetsLoaded = true;

            // Render the 11 Full Poster Rows in #home11VodBouquetsRowsContainer
            rowsContainer.innerHTML = '';
            const rowsFrag = document.createDocumentFragment();
            selected11.forEach((b, idx) => {
                const sec = document.createElement('section');
                sec.className = 'section-wrap';
                sec.id = `homeVodBouquetSec_${idx}`;
                sec.setAttribute('data-bouquet-type', b.isSeries ? 'vod' : 'movies');
                const isTop10Row = idx === 0;
                const badgeBg = isTop10Row
                    ? 'rgba(245, 158, 11, 0.2)'
                    : (b.isSeries ? 'rgba(168, 85, 247, 0.2)' : 'rgba(14, 165, 233, 0.2)');
                const badgeColor = isTop10Row
                    ? '#fbbf24'
                    : (b.isSeries ? '#c084fc' : '#38bdf8');
                const badgeBorder = isTop10Row
                    ? 'rgba(245, 158, 11, 0.45)'
                    : (b.isSeries ? 'rgba(168, 85, 247, 0.45)' : 'rgba(14, 165, 233, 0.45)');
                const headingText = isTop10Row
                    ? `أفضل 10 اليوم • ${b.name}`
                    : b.name;

                const rowIconSvg = isTop10Row
                    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z"/></svg>`
                    : (b.isSeries
                        ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>`
                        : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 8h4"/><path d="M3 16h4"/><path d="M17 8h4"/><path d="M17 16h4"/></svg>`);

                sec.innerHTML = `
                    <div class="section-header">
                        <div class="section-title-wrap">
                            <div class="section-icon-badge" style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">${rowIconSvg}</div>
                            <h2 class="section-title">${escapeHtml(headingText)}</h2>
                        </div>
                        <span class="section-more-link" id="homeOpenBouquetBtn_${idx}">عرض الكل ◂</span>
                    </div>
                    <div class="scroll-row" id="homeVodBouquetRow_${idx}">
                        <div style="padding:24px;color:#94a3b8;font-weight:800;font-size:12.5px;">جاري جلب محتوى "${escapeHtml(b.name)}"...</div>
                    </div>
                `;
                rowsFrag.appendChild(sec);
            });
            rowsContainer.appendChild(rowsFrag);

            // Bind "عرض الكل" buttons and load shows for each of the 11 bouquets
            selected11.forEach((b, idx) => {
                const openBtn = document.getElementById(`homeOpenBouquetBtn_${idx}`);
                if (openBtn) {
                    openBtn.onclick = () => window.openHomeVodBouquet(b.id, b.isSeries);
                }
            });

            // Helper to bind automatic next-page infinite scroll when user drags/scrolls near the end of a bouquet row
            function bindBouquetRowInfiniteScroll(rowEl, bouquetObj, isTop10Row, initialShows) {
                if (!rowEl || rowEl._infiniteScrollBound) return;
                rowEl._infiniteScrollBound = true;
                let currentPage = 1;
                let isFetchingNext = false;
                let reachedEnd = false;
                const seenKeys = new Set();
                if (Array.isArray(initialShows)) {
                    initialShows.forEach(s => {
                        const k = String((s && (s.id || s.name || s.title)) || '').trim();
                        if (k) seenKeys.add(k);
                    });
                }

                rowEl.addEventListener('scroll', async () => {
                    if (isFetchingNext || reachedEnd) return;
                    const lastCard = rowEl.lastElementChild;
                    if (!lastCard) return;
                    const rowRect = rowEl.getBoundingClientRect();
                    const lastRect = lastCard.getBoundingClientRect();
                    // In RTL, items extend to the left; when distance from left edge of container to last card is < 650px, load next page
                    if (rowRect.left - lastRect.right < 650) {
                        isFetchingNext = true;
                        const nextPage = currentPage + 1;
                        try {
                            const endpoint = bouquetObj.isSeries
                                ? `${API_BASE}/api/series/shows?topicId=${encodeURIComponent(bouquetObj.id)}&page=${nextPage}`
                                : `${API_BASE}/api/movies/shows?topicId=${encodeURIComponent(bouquetObj.id)}&page=${nextPage}`;
                            const res = await fetch(endpoint);
                            const data = await res.json();
                            const rawShows = (data && Array.isArray(data.shows)) ? data.shows : [];
                            const newShows = [];
                            rawShows.forEach(s => {
                                const k = String((s && (s.id || s.name || s.title)) || '').trim();
                                if (k && !seenKeys.has(k)) {
                                    seenKeys.add(k);
                                    newShows.push(s);
                                }
                            });
                            if (newShows.length > 0) {
                                currentPage = nextPage;
                                renderHomeBouquetPosterRow(rowEl, newShows, bouquetObj, false, true);
                            } else {
                                reachedEnd = true;
                            }
                        } catch (e) {
                            // Allow retry on next scroll if network hiccuped
                        }
                        isFetchingNext = false;
                    }
                }, { passive: true });
            }

            const loadedRowIndices = new Set();
            async function loadSingleHomeBouquetRow(rowIdx) {
                if (loadedRowIndices.has(rowIdx)) return;
                loadedRowIndices.add(rowIdx);
                const b = selected11[rowIdx];
                const rowEl = document.getElementById(`homeVodBouquetRow_${rowIdx}`);
                if (!b || !rowEl) return;

                const cacheKey = `shabab_home_11b_${b.isSeries ? 's' : 'm'}_${b.id}`;
                const cachedShows = readLocalCache(cacheKey, null);
                try {
                    const endpoint = b.isSeries
                        ? `${API_BASE}/api/series/shows?topicId=${encodeURIComponent(b.id)}&page=1`
                        : `${API_BASE}/api/movies/shows?topicId=${encodeURIComponent(b.id)}&page=1`;
                    const res = await fetch(endpoint);
                    const data = await res.json();
                    const shows = (data && Array.isArray(data.shows)) ? data.shows : [];
                    if (shows.length > 0) {
                        writeLocalCache(cacheKey, shows.slice(0, 30));
                        renderHomeBouquetPosterRow(rowEl, shows, b, rowIdx === 0, false);
                        bindBouquetRowInfiniteScroll(rowEl, b, rowIdx === 0, shows);
                        if (rowIdx === 0 && (!fetchedMatches || fetchedMatches.length === 0) && _homeHeroItems.length === 0) {
                            setupRealHomeHeroFromVod(shows[0], b.isSeries);
                        }
                    } else if (!cachedShows || cachedShows.length === 0) {
                        rowEl.innerHTML = `<div style="padding:20px;color:#94a3b8;font-weight:700;font-size:12.5px;">انقر على "عرض الكل" لاستعراض جميع العناوين داخل هذه الباقة.</div>`;
                    }
                } catch (err) {
                    if (!cachedShows || cachedShows.length === 0) {
                        rowEl.innerHTML = `<div style="padding:20px;color:#94a3b8;font-weight:700;font-size:12.5px;">انقر على "عرض الكل" لتصفح هذه الباقة.</div>`;
                    }
                }
            }

            // 1. Render all cached rows immediately at 0ms so returning visitors see instant posters
            selected11.forEach((b, rowIdx) => {
                const rowEl = document.getElementById(`homeVodBouquetRow_${rowIdx}`);
                if (!rowEl) return;
                const cacheKey = `shabab_home_11b_${b.isSeries ? 's' : 'm'}_${b.id}`;
                const cachedShows = readLocalCache(cacheKey, null);
                if (Array.isArray(cachedShows) && cachedShows.length > 0) {
                    renderHomeBouquetPosterRow(rowEl, cachedShows, b, rowIdx === 0, false);
                    bindBouquetRowInfiniteScroll(rowEl, b, rowIdx === 0, cachedShows);
                }
            });

            // 2. Load the first 2 visible rows immediately, and lazy-load rows 2..10 via IntersectionObserver as user scrolls
            loadSingleHomeBouquetRow(0);
            loadSingleHomeBouquetRow(1);

            if ('IntersectionObserver' in window) {
                const rowObs = new IntersectionObserver((entries, obs) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            const secEl = entry.target;
                            const idxAttr = Number(secEl.getAttribute('data-home-row-idx'));
                            obs.unobserve(secEl);
                            if (!isNaN(idxAttr)) {
                                loadSingleHomeBouquetRow(idxAttr);
                            }
                        }
                    });
                }, { rootMargin: '700px 0px' });

                for (let idx = 2; idx < selected11.length; idx++) {
                    const secEl = document.getElementById(`homeVodBouquetSec_${idx}`);
                    if (secEl) {
                        secEl.setAttribute('data-home-row-idx', String(idx));
                        rowObs.observe(secEl);
                    }
                }
            } else {
                for (let idx = 2; idx < selected11.length; idx++) {
                    setTimeout(() => loadSingleHomeBouquetRow(idx), (idx - 1) * 350);
                }
            }
        }

        let _heroPulseMessages = [];
        let _heroPulseIdx = 0;
        let _heroPulseTimer = null;
        let _heroBackdropUpdated = false;
        let _latestFeaturedVodTitle = '';

        function updateHeroTimeGreeting() {
            const pill = document.getElementById('heroTimeGreetingPill');
            if (!pill) return;
            const hr = new Date().getHours();
            if (hr >= 5 && hr < 12) {
                pill.textContent = 'صباح الخير ومشاهدة ممتعة';
            } else if (hr >= 12 && hr < 17) {
                pill.textContent = 'طاب يومك في استراحة الشبكة';
            } else if (hr >= 17 && hr < 20) {
                pill.textContent = 'مساء الخير والترفيه الفاخر';
            } else {
                pill.textContent = 'سهرة سينمائية ورياضية ممتعة';
            }
        }
        updateHeroTimeGreeting();

        function rebuildHeroVipPulseMessages() {
            const msgs = [];
            if (Array.isArray(_homeHeroItems) && _homeHeroItems.length > 0) {
                _homeHeroItems.slice(0, 3).forEach(m => {
                    if (!m) return;
                    const statusLbl = m.isTrulyLive
                        ? `مباشر الآن (${m.score1} - ${m.score2})`
                        : (m.isTrulyFinished ? `انتهت (${m.score1} - ${m.score2})` : m.timeStr);
                    msgs.push({
                        tag: m.isTrulyLive ? 'مباشر الآن' : 'قمة اليوم',
                        text: `${m.titleStr} • ${statusLbl} • ${m.chName}`
                    });
                });
            }
            if (_latestFeaturedVodTitle) {
                msgs.push({
                    tag: 'سينما VIP',
                    text: `يعرض في مكتبة السينما والمسلسلات: ${_latestFeaturedVodTitle} بجودة عالية`
                });
            }
            msgs.push({
                tag: 'نبض الشبكة',
                text: 'سيرفر البث المباشر ومكتبة الأفلام يعملان بأعلى سرعة على شبكتك الآن'
            });
            _heroPulseMessages = msgs;
        }

        function startHeroVipPulseTicker() {
            rebuildHeroVipPulseMessages();
            const textEl = document.getElementById('heroLivePulseText');
            const tagEl = document.getElementById('heroPulseBadgeTag');
            if (!textEl || _heroPulseMessages.length === 0) return;

            const showPulseAt = (idx) => {
                const item = _heroPulseMessages[idx % _heroPulseMessages.length];
                if (!item) return;
                if (tagEl && item.tag) tagEl.textContent = item.tag;
                textEl.style.opacity = '0.25';
                setTimeout(() => {
                    textEl.textContent = item.text;
                    textEl.style.opacity = '1';
                }, 140);
            };

            showPulseAt(0);
            if (_heroPulseTimer) clearInterval(_heroPulseTimer);
            if (_heroPulseMessages.length > 1) {
                _heroPulseTimer = setInterval(() => {
                    if (currentMode === 'home' && !document.hidden && _heroPulseMessages.length > 1) {
                        _heroPulseIdx = (_heroPulseIdx + 1) % _heroPulseMessages.length;
                        showPulseAt(_heroPulseIdx);
                    }
                }, 4500);
            }
        }

        function renderHomeBouquetPosterRow(container, shows, bouquetInfo, isTop10Row, appendMode) {
            if (!container || !Array.isArray(shows) || shows.length === 0) return;
            const isSeries = Boolean(bouquetInfo && bouquetInfo.isSeries);
            const frag = document.createDocumentFragment();

            // Populate the VIP Hero matrix backdrop with real movie/series posters from the first loaded row
            if (isTop10Row && !appendMode && !_heroBackdropUpdated && shows.length >= 4) {
                _heroBackdropUpdated = true;
                const firstShowTitle = String(shows[0].name || shows[0].title || '').trim();
                if (firstShowTitle) {
                    _latestFeaturedVodTitle = firstShowTitle;
                    rebuildHeroVipPulseMessages();
                }
                const matrixImgs = document.querySelectorAll('#heroMatrixContainer .hero-poster-item img');
                if (matrixImgs && matrixImgs.length > 0) {
                    matrixImgs.forEach((imgEl, i) => {
                        const s = shows[i % shows.length];
                        if (s && (s.image || s.poster)) {
                            const pInfo = resolveMediaLogo(s.image || s.poster || '', 'img/c4.jpg', 220);
                            imgEl.src = pInfo.primary;
                            imgEl.setAttribute('data-backup-src', pInfo.backup);
                            imgEl.onerror = function() { window._handleLogoErr(this); };
                        }
                    });
                }
            }

            // Render ALL shows in the page (no 14-item cutoff!), and if it's Top 10 row, items 0..9 get rank numbers while 10+ continue seamlessly
            shows.forEach((item, idx) => {
                const titleStr = String(item.name || item.title || (isSeries ? 'مسلسل' : 'فيلم')).trim();
                const posterInfo = resolveMediaLogo(item.image || item.poster || '', 'img/c4.jpg', 280);

                const card = document.createElement('div');
                card.className = 'cinema-poster-card';
                card.title = titleStr;
                card.innerHTML = `
                    <img alt="${escapeHtml(titleStr)}" class="cinema-poster-img" src="${escapeHtml(posterInfo.primary)}" data-backup-src="${escapeHtml(posterInfo.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">
                    <div class="cinema-poster-live-caption">${escapeHtml(titleStr)}</div>
                `;

                const onPosterTap = () => {
                    switchAppMode(isSeries ? 'vod' : 'movies', true, true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    openVodShowOrPlayMovie(Object.assign({}, item, { isMovie: !isSeries, isSeries: Boolean(isSeries) }), false);
                };

                if (isTop10Row && !appendMode && idx < 10) {
                    const wrap = document.createElement('div');
                    wrap.className = 'top10-poster-wrap';
                    wrap.title = titleStr;
                    const rankSpan = document.createElement('span');
                    rankSpan.className = 'top10-rank-num';
                    rankSpan.textContent = String(idx + 1);
                    wrap.appendChild(card);
                    wrap.appendChild(rankSpan);
                    wrap.onclick = onPosterTap;
                    frag.appendChild(wrap);
                } else {
                    card.onclick = onPosterTap;
                    frag.appendChild(card);
                }
            });

            if (!appendMode) {
                container.innerHTML = '';
            }
            container.appendChild(frag);
            if (typeof window.registerAutoScrollingCinemaRow === 'function') {
                window.registerAutoScrollingCinemaRow(container);
            }
        }

        function setupRealHomeHeroCarousel(matches) {
            updateHeroTimeGreeting();
            if (!Array.isArray(matches) || matches.length === 0) {
                startHeroVipPulseTicker();
                return;
            }
            const sorted = [...matches].sort((a, b) => {
                const na = extractNormalizedMatch(a);
                const nb = extractNormalizedMatch(b);
                if (na.isTrulyLive && !nb.isTrulyLive) return -1;
                if (!na.isTrulyLive && nb.isTrulyLive) return 1;
                if (!na.isTrulyFinished && nb.isTrulyFinished) return -1;
                if (na.isTrulyFinished && !nb.isTrulyFinished) return 1;
                return 0;
            });
            _homeHeroItems = sorted.slice(0, 5).map(extractNormalizedMatch).filter(Boolean);
            const liveCount = matches.filter(m => {
                const nm = extractNormalizedMatch(m);
                return nm && nm.isTrulyLive;
            }).length;
            const pulseMatchesEl = document.getElementById('heroPulseMatchesCount');
            if (pulseMatchesEl) {
                pulseMatchesEl.textContent = liveCount > 0
                    ? `${liveCount} مباريات جارية الآن`
                    : `${matches.length} مباراة في جدول اليوم`;
            }
            startHeroVipPulseTicker();
        }

        function renderActiveHeroMatch(idx) {
            // Handled by Live Network Pulse Ticker in VIP Lounge Hero
        }

        function setupRealHomeHeroFromVod(show, isSeries) {
            if (!show) return;
            const titleStr = String(show.name || show.title || '').trim();
            if (titleStr) {
                _latestFeaturedVodTitle = titleStr;
                startHeroVipPulseTicker();
            }
        }

        function renderRealHomeMatchesRow(matches) {
            const container = document.getElementById('homeMatchesRow');
            if (!container || !Array.isArray(matches) || matches.length === 0) return;

            const frag = document.createDocumentFragment();
            matches.forEach(rawMatch => {
                const m = extractNormalizedMatch(rawMatch);
                if (!m) return;

                let statusBadge = `<span style="color:#94a3b8;font-weight:800;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${escapeHtml(m.timeStr)}</span>`;
                if (m.isTrulyLive) {
                    statusBadge = `<span style="color:#ef4444;font-weight:900;"><span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#ef4444;margin-left:3px;box-shadow:0 0 5px #ef4444;"></span>${escapeHtml(m.rawStatusText || 'مباشر الآن')}</span>`;
                } else if (m.isTrulyFinished) {
                    statusBadge = `<span style="color:#10b981;font-weight:800;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:-1px;margin-left:3px;"><polyline points="20 6 9 17 4 12"/></svg>انتهت</span>`;
                }

                const scoreText = (m.isTrulyLive || m.isTrulyFinished || m.hasScores)
                    ? `${m.score1} : ${m.score2}`
                    : '- : -';

                const logo1 = resolveMediaLogo(m.logo1Raw, 'img/c1.jpg', 80);
                const logo2 = resolveMediaLogo(m.logo2Raw, 'img/c2.jpg', 80);
                const commDisplay = m.commentator
                    ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>${escapeHtml(m.commentator)}`
                    : `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><path d="M2 12h20"/><path d="M7 12a5 5 0 0 1 10 0"/><path d="M4 12a8 8 0 0 1 16 0"/></svg>بث مباشر`;

                const tourIconHtml = m.tourLogo
                    ? `<img src="${escapeHtml(m.tourLogo)}" alt="" referrerpolicy="no-referrer" loading="lazy" style="width:14px;height:14px;object-fit:contain;vertical-align:-2px;margin-left:4px;flex-shrink:0;" onerror="this.style.display='none'">`
                    : `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;flex-shrink:0;"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;

                const card = document.createElement('div');
                card.className = 'mini-match-card';
                card.innerHTML = `
                    <div class="mini-match-header">
                        <span style="color:#38bdf8;max-width:175px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-flex;align-items:center;">${tourIconHtml}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(m.tour)}</span></span>
                        ${statusBadge}
                    </div>
                    <div class="mini-match-teams">
                        <div class="mini-team">
                            <img alt="${escapeHtml(m.t1)}" class="mini-team-logo" src="${escapeHtml(logo1.primary)}" data-backup-src="${escapeHtml(logo1.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">
                            <span class="mini-team-name" title="${escapeHtml(m.t1)}">${escapeHtml(m.t1)}</span>
                        </div>
                        <div class="mini-score-box">${escapeHtml(scoreText)}</div>
                        <div class="mini-team">
                            <img alt="${escapeHtml(m.t2)}" class="mini-team-logo" src="${escapeHtml(logo2.primary)}" data-backup-src="${escapeHtml(logo2.backup)}" referrerpolicy="no-referrer" loading="lazy" onerror="window._handleLogoErr(this);">
                            <span class="mini-team-name" title="${escapeHtml(m.t2)}">${escapeHtml(m.t2)}</span>
                        </div>
                    </div>
                    <div class="mini-match-footer">
                        <span style="max-width:135px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>${escapeHtml(m.chName)}</span>
                        <span style="max-width:125px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${commDisplay}</span>
                    </div>
                `;

                card.onclick = () => {
                    window.playHomeMatch(m.chId, m.titleStr, m.chName);
                };

                frag.appendChild(card);
            });

            container.innerHTML = '';
            container.appendChild(frag);
        }

        function renderRealHomeChannelsRow(channels, appendMode) {
            const container = document.getElementById('homeChannelsRow');
            if (!container || !Array.isArray(channels) || channels.length === 0) return;

            const pulseChannelsEl = document.getElementById('heroPulseChannelsCount');
            if (pulseChannelsEl && !appendMode) {
                pulseChannelsEl.textContent = `+${channels.length} قناة مباشرة نشطة`;
            }

            const frag = document.createDocumentFragment();
            channels.forEach(ch => {
                const chName = String(ch.name || ch.title || 'قناة مباشرة').trim();
                const logoInfo = resolveMediaLogo(ch.image || ch.img_url || ch.logo || '', 'img/c1.jpg', 120, chName);
                const badge = ch.badge || '4K HD';

                const card = document.createElement('div');
                card.className = 'fast-ch-card';
                card.innerHTML = `
                    <span class="fast-ch-live-pill"><span class="live-blink-dot" style="width:5px;height:5px;"></span>LIVE</span>
                    <div class="fast-ch-logo-wrap">
                        <img src="${escapeHtml(logoInfo.primary)}" data-backup-src="${escapeHtml(logoInfo.backup)}" data-local-src="${escapeHtml(logoInfo.local)}" referrerpolicy="no-referrer" alt="${escapeHtml(chName)}" loading="lazy" onerror="window._handleLogoErr(this);">
                    </div>
                    <span class="fast-ch-name" title="${escapeHtml(chName)}">${escapeHtml(chName)}</span>
                    <span class="fast-ch-badge">${escapeHtml(String(badge))}</span>
                `;

                card.onclick = () => {
                    switchAppMode('tv', true);
                    playLiveChannelObject(ch, true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                frag.appendChild(card);
            });

            if (!appendMode) {
                container.innerHTML = '';
            }
            container.appendChild(frag);
        }

        const heroVipLiveTvBtn = document.getElementById('heroVipLiveTvBtn');
        if (heroVipLiveTvBtn) {
            heroVipLiveTvBtn.addEventListener('click', () => {
                const chSec = document.getElementById('homeChannelsSectionWrap');
                if (chSec) {
                    chSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else {
                    window.switchAppTab('tv');
                }
            });
        }

        const heroVipMatchesBtn = document.getElementById('heroVipMatchesBtn');
        if (heroVipMatchesBtn) {
            heroVipMatchesBtn.addEventListener('click', () => {
                const matchesSec = document.getElementById('homeMatchesSectionWrap');
                if (matchesSec) {
                    matchesSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else {
                    window.switchAppTab('matches');
                }
            });
        }

        const heroVipCinemaBtn = document.getElementById('heroVipCinemaBtn');
        if (heroVipCinemaBtn) {
            heroVipCinemaBtn.addEventListener('click', () => {
                const vodSec = document.getElementById('home11VodBouquetsRowsContainer');
                if (vodSec) {
                    vodSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else {
                    window.switchAppTab('movies');
                }
            });
        }

        document.querySelectorAll('#bottomDockNav .dock-nav-item, #mainModeTabs .filter-btn, .sami-header-nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.mode || 'home';
                switchAppMode(target, false);
                if (target !== 'home') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            });
        });

        // Smart Instant Search Input & Button (with 350ms Debounce + Enter/Button)
        const globalSmartSearchInput = document.getElementById('globalSmartSearchInput');
        const globalSmartSearchBtn = document.getElementById('globalSmartSearchBtn');
        let searchDebounceTimer = null;

        if (globalSmartSearchBtn && globalSmartSearchInput) {
            globalSmartSearchBtn.addEventListener('click', () => {
                if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
                executeSmartSearch(globalSmartSearchInput.value);
            });
            globalSmartSearchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
                    executeSmartSearch(globalSmartSearchInput.value);
                }
            });
            globalSmartSearchInput.addEventListener('input', (e) => {
                const val = String(e.target.value || '').trim();
                if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
                if (val.length >= 2) {
                    searchDebounceTimer = setTimeout(() => {
                        executeSmartSearch(val);
                    }, 350);
                } else if (val.length === 0) {
                    if (currentMode === 'tv') loadTopicsAndChannels('tv');
                    else if (currentMode === 'matches') loadDailySportMatches();
                    else if (currentMode === 'highlights') loadVodLibrary('sports_highlights');
                    else if (currentMode === 'movies') loadMoviesLibrary();
                    else if (currentMode === 'vod') loadVodLibrary();
                    else if (currentMode === 'masstv') loadMasstvDedicatedSection();
                    else if (currentMode === 'favorites') loadFavoriteChannelsSection();
                }
            });
        }

        // Theme Toggle
        const fabThemeToggle = document.getElementById('fabThemeToggle');
        const themeIcon = document.getElementById('themeIcon');

        function setTheme(isLight) {
            if (isLight) {
                document.documentElement.classList.add('light-theme');
                document.body.classList.add('light-theme');
                themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
                localStorage.setItem('theme_mode', 'light');
            } else {
                document.documentElement.classList.remove('light-theme');
                document.body.classList.remove('light-theme');
                themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>';
                localStorage.setItem('theme_mode', 'dark');
            }
        }

        const savedTheme = localStorage.getItem('theme_mode');
        if (savedTheme === 'light') {
            setTheme(true);
        }

        fabThemeToggle.addEventListener('click', () => {
            const isLight = document.body.classList.contains('light-theme');
            setTheme(!isLight);
        });

        // Smart Navbar auto-hide on scroll down
        let lastScrollY = window.scrollY;
        const navbar = document.getElementById('navbar');
        window.addEventListener('scroll', () => {
            if (!navbar) return;
            const currentScrollY = window.scrollY;
            if (currentScrollY > 120 && currentScrollY > lastScrollY) {
                navbar.classList.add('nav-hidden');
            } else {
                navbar.classList.remove('nav-hidden');
            }
            lastScrollY = currentScrollY;
        }, { passive: true });

        // Ensure clean, natural picture rendering with no CSS color filters
        const mainVideoPlayer = document.getElementById('mainVideoPlayer');
        if (mainVideoPlayer) {
            mainVideoPlayer.classList.remove('v-color-sports', 'v-color-cinema', 'v-color-vivid', 'v-color-normal');
            mainVideoPlayer.style.filter = 'none';
        }
        try { localStorage.removeItem('shabab_video_color_mode'); } catch (e) {}


        // Real Stream Quality Control & Server Source Switching (Default Lowest Quality SD / 144p-240p + 100K Server Compression)
        const qualitySelect = document.getElementById('streamQualitySelect');

        function findLowestQualityLevelIndex(levels) {
            if (!levels || !levels.length) return 0;
            let lowestIdx = 0;
            let lowestScore = Infinity;
            for (let i = 0; i < levels.length; i++) {
                const lvl = levels[i];
                const h = lvl.height || 9999;
                const bw = lvl.bitrate || 99999999;
                const score = (h * 100000) + (bw / 1000);
                if (score < lowestScore) {
                    lowestScore = score;
                    lowestIdx = i;
                }
            }
            return lowestIdx;
        }

        function syncRealQualityLevels(manifestData) {
            if (!qualitySelect) return;

            // Preserve existing real channel quality options (`srv_0`, `srv_1`, ...)
            const existingServerOptions = [];
            Array.from(qualitySelect.querySelectorAll('option')).forEach(opt => {
                if (opt.value && opt.value.indexOf('srv_') === 0) {
                    existingServerOptions.push({ value: opt.value, text: opt.textContent.replace(/^🖥️\s*/, '') });
                }
            });

            qualitySelect.innerHTML = '';

            // 1. Append real channel quality options (`srv_0`, `srv_1`, ...)
            existingServerOptions.forEach(srv => {
                const opt = document.createElement('option');
                opt.value = srv.value;
                opt.textContent = srv.text;
                if (currentPlayingItem && srv.value === ('srv_' + currentPlayingItem.activeSourceIdx)) {
                    opt.selected = true;
                }
                qualitySelect.appendChild(opt);
            });

            // 2. Only if there are no multi-server options and the HLS manifest itself has multiple internal levels, list them and lock to fixed level (no Auto)
            if (existingServerOptions.length === 0 && manifestData && manifestData.levels && manifestData.levels.length > 0) {
                const lockedIdx = (hlsInstance && hlsInstance.currentLevel >= 0) ? hlsInstance.currentLevel : 0;
                if (hlsInstance) {
                    hlsInstance.currentLevel = lockedIdx;
                    hlsInstance.loadLevel = lockedIdx;
                }
                manifestData.levels.forEach((lvl, idx) => {
                    if (!lvl.height) return;
                    const opt = document.createElement('option');
                    opt.value = String(idx);
                    opt.textContent = `${lvl.height}p`;
                    if (idx === lockedIdx) opt.selected = true;
                    qualitySelect.appendChild(opt);
                });
            }

            const activeSrc = currentPlayingItem && currentPlayingItem.sources
                ? (currentPlayingItem.sources.find(s => s.index === currentPlayingItem.activeSourceIdx) || currentPlayingItem.sources[currentPlayingItem.activeSourceIdx])
                : null;
            const activeLbl = activeSrc ? (activeSrc.baseLabel || activeSrc.label || '') : '';
            document.getElementById('playerStatusText').textContent = activeLbl
                ? `البث مباشر (${activeLbl})`
                : 'البث مباشر';
        }

        if (qualitySelect) {
            qualitySelect.addEventListener('change', (e) => {
                const val = e.target.value;
                window._force100kMode = false;
                window._autoEcoActive = false;

                // If user selected a real Quality / Server Source (`srv_0`, `srv_1`, ...)
                if (val && val.indexOf('srv_') === 0) {
                    const srvIdx = parseInt(val.replace('srv_', ''), 10);
                    if (!isNaN(srvIdx)) {
                        if (currentPlayingItem) {
                            currentPlayingItem._manualSelect = true;
                            const chosenSrc = (currentPlayingItem.sources || []).find(s => s.index === srvIdx);
                            if (chosenSrc && chosenSrc.shortQuality) {
                                window._preferredShortQuality = chosenSrc.shortQuality;
                            }
                        }
                        clearInvisibleQualityStepUpMonitor();
                        selectServerOrQualityOption(srvIdx, false, false);
                    }
                    return;
                }

                if (!hlsInstance) return;

                const numericIdx = parseInt(val, 10);
                if (!isNaN(numericIdx) && hlsInstance.levels && hlsInstance.levels[numericIdx]) {
                    hlsInstance.currentLevel = numericIdx;
                    const lvl = hlsInstance.levels[numericIdx];
                    const label = lvl.height ? `${lvl.height}p` : `جودة ${numericIdx + 1}`;
                    document.getElementById('playerStatusText').textContent = `البث مباشر (${label})`;
                }
            });
        }

        // =====================================================================
        // AUTO PICTURE-IN-PICTURE & BACKGROUND STREAM CONTINUITY ON BROWSER EXIT
        // =====================================================================
        try {
            if (videoElement) {
                videoElement.autoPictureInPicture = true;
                videoElement.disablePictureInPicture = false;
                videoElement.setAttribute('autopictureinpicture', '');
            }
        } catch (e) {}

        async function enterFloatingPiPPlayer() {
            if (!videoElement || (!videoElement.src && !hlsInstance)) return false;
            try {
                if (document.pictureInPictureElement === videoElement) return true;
                if (document.pictureInPictureEnabled && typeof videoElement.requestPictureInPicture === 'function') {
                    await videoElement.requestPictureInPicture();
                    return true;
                }
                if (typeof videoElement.webkitSetPresentationMode === 'function' && videoElement.webkitPresentationMode !== 'picture-in-picture') {
                    videoElement.webkitSetPresentationMode('picture-in-picture');
                    return true;
                }
            } catch (err) {}
            return false;
        }

        async function toggleFloatingPiPPlayer() {
            if (!videoElement) return;
            try {
                if (document.pictureInPictureElement) {
                    await document.exitPictureInPicture();
                    return;
                }
                if (typeof videoElement.webkitSetPresentationMode === 'function' && videoElement.webkitPresentationMode === 'picture-in-picture') {
                    videoElement.webkitSetPresentationMode('inline');
                    return;
                }
                await enterFloatingPiPPlayer();
            } catch (err) {}
        }

        const pipToggleBtn = document.getElementById('pipToggleBtn');
        if (pipToggleBtn) {
            pipToggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFloatingPiPPlayer();
            });
        }

        window._syncMediaSessionForAutoPiP = function() {
            try {
                if (!('mediaSession' in navigator)) return;
                const title = (currentPlayingItem && currentPlayingItem.name) || document.getElementById('activeChannelTitle')?.textContent || 'البث المباشر';
                const isVod = currentPlayingItem && currentPlayingItem.type === 'vod';
                if (typeof MediaMetadata !== 'undefined') {
                    navigator.mediaSession.metadata = new MediaMetadata({
                        title: title,
                        artist: 'سامي بلس لاستراحات الشبكات',
                        album: isVod ? 'مكتبة الأفلام والمسلسلات' : 'البث التلفزيوني المباشر'
                    });
                }
                navigator.mediaSession.playbackState = (videoElement && !videoElement.paused) ? 'playing' : 'paused';

                navigator.mediaSession.setActionHandler('play', function() {
                    window._userExplicitlyPaused = false;
                    if (hlsInstance) {
                        try { hlsInstance.startLoad(); } catch (e) {}
                    }
                    if (videoElement) videoElement.play().catch(function() {});
                });
                navigator.mediaSession.setActionHandler('pause', function() {
                    window._userExplicitlyPaused = true;
                    if (videoElement) videoElement.pause();
                });
                // Chrome 120+ & Safari Automatic Picture-in-Picture handler when user exits browser / switches apps
                navigator.mediaSession.setActionHandler('enterpictureinpicture', function() {
                    enterFloatingPiPPlayer();
                });
            } catch (e) {}
        };

        // When user exits/minimizes the browser, pop out Picture-in-Picture & keep the stream playing continuously
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (videoElement && !window._userExplicitlyPaused && currentPlayingItem && !window._networkBlocked) {
                    enterFloatingPiPPlayer();
                    if (hlsInstance) {
                        try { hlsInstance.startLoad(); } catch (e) {}
                    }
                    if (videoElement.paused) {
                        videoElement.play().catch(() => {});
                    }
                }
            } else {
                // When user returns to the browser, dock PiP back smoothly and keep playing
                if (document.pictureInPictureElement === videoElement) {
                    document.exitPictureInPicture().catch(() => {});
                } else if (videoElement && typeof videoElement.webkitSetPresentationMode === 'function' && videoElement.webkitPresentationMode === 'picture-in-picture') {
                    try { videoElement.webkitSetPresentationMode('inline'); } catch (e) {}
                }
                if (videoElement && !window._userExplicitlyPaused && currentPlayingItem && !window._networkBlocked) {
                    if (hlsInstance) {
                        try { hlsInstance.startLoad(); } catch (e) {}
                    }
                    if (videoElement.paused) {
                        videoElement.play().catch(() => {});
                    }
                }
            }
        });

        window.addEventListener('pagehide', () => {
            if (videoElement && !window._userExplicitlyPaused && currentPlayingItem && !window._networkBlocked) {
                enterFloatingPiPPlayer();
            }
        });

        // Initialize Favorites Count & Pre-warm Bouquets in Background while Visitor is on Home Section
        updateFavoritesTabBadge();
        (function initInstantPlaybackAndBouquets() {
            if (typeof window._checkNetworkSubscriptionStatus === 'function') {
                window._checkNetworkSubscriptionStatus(false);
            }
            if (currentMode !== 'home') {
                loadTopicsAndChannels('tv');
                if (!currentPlayingItem) {
                    const lastWatched = readLocalCache(CACHE_KEYS.LAST_WATCHED, null);
                    if (lastWatched && lastWatched.id) {
                        playLiveChannelObject(lastWatched, false);
                    } else if (typeof CHANNELS_DATA !== 'undefined' && CHANNELS_DATA.length > 0) {
                        playLiveChannelObject(CHANNELS_DATA[0], false);
                    }
                }
            } else {
                // Pre-fetch TV topics silently so switching to TV tab is instant
                setTimeout(function() {
                    const cachedTv = readLocalCache(CACHE_KEYS.TV_TOPICS, []);
                    if (Array.isArray(cachedTv) && cachedTv.length > 0) {
                        tvTopicsCache = cachedTv;
                    } else {
                        fetch(`${API_BASE}/api/topics?type=tv`)
                            .then(r => r.json())
                            .then(d => {
                                if (d && Array.isArray(d.topics) && d.topics.length > 0) {
                                    tvTopicsCache = d.topics;
                                    writeLocalCache(CACHE_KEYS.TV_TOPICS, d.topics);
                                }
                            })
                            .catch(() => {});
                    }
                }, 400);
            }

            // Silent Background Pre-Warmer: Preloads VOD topics, first topic shows, and first 12 poster images into browser cache
            setTimeout(async function prewarmVodLibraryAndPosters() {
                try {
                    if (!vodTopicsCache || vodTopicsCache.length === 0) {
                        const cachedVodTopics = readLocalCache(CACHE_KEYS.VOD_TOPICS, []);
                        if (Array.isArray(cachedVodTopics) && cachedVodTopics.length > 0) {
                            vodTopicsCache = cachedVodTopics;
                        } else {
                            const r = await fetch(`${API_BASE}/api/vod/topics`);
                            const d = await r.json();
                            if (d && Array.isArray(d.topics) && d.topics.length > 0) {
                                vodTopicsCache = d.topics;
                                writeLocalCache(CACHE_KEYS.VOD_TOPICS, d.topics);
                            }
                        }
                    }
                    if (vodTopicsCache && vodTopicsCache.length > 0) {
                        const firstTopicId = currentVodTopicId || vodTopicsCache[0].id;
                        const vodCacheKey = `${CACHE_KEYS.VOD_SHOWS_PREFIX}${firstTopicId}_p1`;
                        let shows = readLocalCache(vodCacheKey, null);
                        if (!shows || !Array.isArray(shows) || shows.length === 0) {
                            const sr = await fetch(`${API_BASE}/api/vod/shows?topicId=${encodeURIComponent(firstTopicId)}&page=1`);
                            const sd = await sr.json();
                            if (sd && Array.isArray(sd.shows) && sd.shows.length > 0) {
                                shows = sd.shows;
                                writeLocalCache(vodCacheKey, shows);
                            }
                        }
                        if (Array.isArray(shows) && shows.length > 0) {
                            shows.slice(0, 12).forEach(function(s) {
                                const pInfo = resolveMediaLogo(s.image, 'img/c4.jpg', 280);
                                if (pInfo && pInfo.primary && pInfo.primary.indexOf('http') === 0) {
                                    const preImg = new Image();
                                    preImg.decoding = 'async';
                                    preImg.src = pInfo.primary;
                                }
                            });
                        }
                    }
                } catch (e) {}
            }, 1200);

            // Populate Home Landing Page with Live Data (Matches, 11 Movies & Series Bouquets, Channels)
            populateHomeWithRealData(false);
            // Re-sync home matches every 45 seconds for live scores without re-rendering the 11 VOD bouquets
            setInterval(() => {
                if (currentMode === 'home' && !document.hidden) {
                    populateHomeWithRealData(true);
                }
            }, 45000);
        })();

        // =====================================================================
        // UNIVERSAL DESKTOP MOUSE DRAG-TO-SCROLL WITH INERTIA MOMENTUM
        // Supports all existing & dynamically created horizontal rows (.scroll-row, .quick-channels-strip, .sami-header-nav, .sami-glass-filters-row)
        // =====================================================================
        (function initUniversalDesktopMouseDragScroll() {
            const DRAG_SELECTORS = '.scroll-row, .quick-channels-strip, .sami-header-nav, .sami-glass-filters-row';
            let activeRow = null;
            let isDown = false;
            let hasDragged = false;
            let suppressClickUntil = 0;
            let startX = 0;
            let startScrollLeft = 0;
            let velX = 0;
            let lastPageX = 0;
            let lastMoveTime = 0;
            let momentumRafId = null;

            function cancelMomentum() {
                if (momentumRafId) {
                    cancelAnimationFrame(momentumRafId);
                    momentumRafId = null;
                }
            }

            function startMomentum(targetEl, initialVelocity) {
                cancelMomentum();
                let currentVel = initialVelocity;
                function step() {
                    if (!targetEl || Math.abs(currentVel) < 0.4) {
                        momentumRafId = null;
                        return;
                    }
                    targetEl.scrollLeft -= currentVel;
                    currentVel *= 0.92; // smooth friction decay
                    momentumRafId = requestAnimationFrame(step);
                }
                momentumRafId = requestAnimationFrame(step);
            }

            document.addEventListener('mousedown', function(e) {
                if (e.button !== 0) return; // left mouse button only
                const row = e.target && e.target.closest ? e.target.closest(DRAG_SELECTORS) : null;
                if (!row) return;
                // Do not hijack native inputs/selects inside a strip
                const tag = (e.target.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

                cancelMomentum();
                activeRow = row;
                isDown = true;
                hasDragged = false;
                startX = e.pageX;
                lastPageX = e.pageX;
                lastMoveTime = performance.now();
                velX = 0;
                startScrollLeft = row.scrollLeft;
            }, { passive: true });

            window.addEventListener('mousemove', function(e) {
                if (!isDown || !activeRow) return;
                const dx = e.pageX - startX;
                if (!hasDragged && Math.abs(dx) > 6) {
                    hasDragged = true;
                    activeRow.classList.add('is-dragging-row');
                }
                if (!hasDragged) return;

                e.preventDefault();
                const now = performance.now();
                const dt = Math.max(1, now - lastMoveTime);
                const stepDx = e.pageX - lastPageX;
                velX = (stepDx / dt) * 15;
                lastPageX = e.pageX;
                lastMoveTime = now;

                activeRow.scrollLeft = startScrollLeft - dx;
            }, { passive: false });

            function endDrag() {
                if (!isDown) return;
                isDown = false;
                if (activeRow) {
                    activeRow.classList.remove('is-dragging-row');
                    if (hasDragged) {
                        suppressClickUntil = performance.now() + 140;
                        if (Math.abs(velX) > 1.2) {
                            startMomentum(activeRow, velX);
                        }
                    }
                }
                activeRow = null;
                hasDragged = false;
            }

            window.addEventListener('mouseup', endDrag);
            window.addEventListener('mouseleave', endDrag);

            // Prevent accidental poster/card click right after a drag gesture finishes
            document.addEventListener('click', function(e) {
                if (performance.now() < suppressClickUntil) {
                    e.preventDefault();
                    e.stopPropagation();
                    suppressClickUntil = 0;
                }
            }, true);
        })();

        // =====================================================================
        // SAMI PLUS+ AUTO-SCROLLING CINEMA MARQUEE ROWS ENGINE (Desktop / Large Screens Only)
        // Completely disabled on mobile phones & touch screens for 0ms lag-free touch scrolling.
        // =====================================================================
        (function initSamiAutoScrollingCinemaMarquee() {
            window.isMobileOrTouchDevice = function() {
                if (window.innerWidth <= 1024) return true;
                if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
                if ('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0)) return true;
                if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test((navigator && navigator.userAgent) || '')) return true;
                return false;
            };

            // On mobile / touch devices, do not register or run any auto-scroll loop
            if (window.isMobileOrTouchDevice()) {
                window.registerAutoScrollingCinemaRow = function() {};
                return;
            }

            const trackedRows = new Set();

            window.registerAutoScrollingCinemaRow = function(rowEl) {
                if (!rowEl || rowEl._samiAutoGlideBound || window.isMobileOrTouchDevice()) return;
                rowEl._samiAutoGlideBound = true;
                rowEl.classList.add('sami-auto-gliding');
                rowEl._samiPaused = false;
                rowEl._samiResumeAt = 0;
                rowEl._samiDir = 1; // 1 = right-to-left in RTL, -1 = gentle reverse
                rowEl._samiSubPx = 0;

                const pauseNow = function() {
                    rowEl._samiPaused = true;
                };
                const resumeSoon = function(delayMs) {
                    rowEl._samiPaused = false;
                    rowEl._samiResumeAt = performance.now() + (typeof delayMs === 'number' ? delayMs : 350);
                };

                rowEl.addEventListener('mouseenter', pauseNow, { passive: true });
                rowEl.addEventListener('mouseleave', function() { resumeSoon(250); }, { passive: true });
                rowEl.addEventListener('pointerdown', pauseNow, { passive: true });
                rowEl.addEventListener('pointerup', function() { resumeSoon(900); }, { passive: true });

                trackedRows.add(rowEl);
            };

            document.querySelectorAll('.scroll-row').forEach(function(el) {
                window.registerAutoScrollingCinemaRow(el);
            });

            let lastTick = performance.now();
            function stepMarqueeRows(now) {
                if (window.isMobileOrTouchDevice()) return;
                const dt = Math.min(50, Math.max(8, now - lastTick));
                lastTick = now;

                if (!document.hidden && trackedRows.size > 0) {
                    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
                    trackedRows.forEach(function(rowEl) {
                        if (!rowEl || !rowEl.isConnected) {
                            trackedRows.delete(rowEl);
                            return;
                        }
                        if (rowEl._samiPaused || rowEl.classList.contains('is-dragging-row') || now < (rowEl._samiResumeAt || 0)) {
                            return;
                        }
                        const maxScroll = rowEl.scrollWidth - rowEl.clientWidth;
                        if (maxScroll <= 24) return;

                        // Only animate rows currently visible in the viewport
                        const rect = rowEl.getBoundingClientRect();
                        if (rect.bottom < -60 || rect.top > vh + 60) return;

                        // Smooth ~36px/sec cinematic glide
                        rowEl._samiSubPx = (rowEl._samiSubPx || 0) + (dt * 0.036);
                        if (rowEl._samiSubPx < 1) return;
                        const deltaPx = Math.floor(rowEl._samiSubPx);
                        rowEl._samiSubPx -= deltaPx;

                        const prevScroll = rowEl.scrollLeft;
                        // In RTL, decreasing scrollLeft moves content from right to left
                        rowEl.scrollLeft -= (deltaPx * (rowEl._samiDir || 1));

                        // If browser clamped scrollLeft at the boundary, flip direction smoothly
                        if (Math.abs(rowEl.scrollLeft - prevScroll) < 0.5) {
                            rowEl._samiDir = -(rowEl._samiDir || 1);
                        }
                    });
                }
                requestAnimationFrame(stepMarqueeRows);
            }
            requestAnimationFrame(stepMarqueeRows);
        })();
