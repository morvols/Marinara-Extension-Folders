(() => {
  "use strict";
  if (
    typeof marinara === "undefined" ||
    typeof marinara.onCleanup !== "function" ||
    !marinara.storage?.get ||
    !marinara.storage?.patch
  )
    return;
  const target = "#settings-section-external-extensions";
  const rules = [
    ["가챠포지", /가챠\s*포지|gacha\s*forge/i],
    [
      "채팅 및 RP 편의성",
      /사칭|모바일|메시지|편의성|북마크|전환기|매크로|macro|커뮤니티|별빛여관|세계 중계판|우체통|^이면(?:$|\s*·\s*SIDE B$)|시메지/i,
    ],
    ["기억 및 프롬프트", /기억|노트|pepper|서재|dispensa|fornello|sorbet/i],
    ["이미지 생성", /illustra|삽화|이미지|옷갈아/i],
    ["번역 및 한글화", /한글화|번역|한국어/],
    ["UI 및 테마", /ui 관리|theme|widgets|뷰어|확장 서랍|확장 정리함/i],
    ["캐릭터 및 페르소나", /캐릭터|페르소나|이식 센터/],
    ["기타", /./],
  ];
  function initial(names) {
    const groups = rules.map(([label], i) => ({ id: "g" + i, label, items: [] }));
    groups.push({ id: "inbox", label: "미분류", items: [] });
    for (const name of names) groups[rules.findIndex(([, re]) => re.test(name))].items.push(name);
    return groups;
  }
  function reconcile(groups, names, identities = []) {
    // Keep the original slot during an inconclusive lookup. Render only mounted names.
    const mounted = new Set(names);
    const left = new Set([...names, ...identities.map(([, name]) => name)]);
    for (const g of groups) g.items = g.items.filter((n) => left.delete(n));
    groups.find((g) => g.id === "inbox").items.push(...[...left].filter((n) => mounted.has(n)));
    return groups;
  }
  function resolveLayout(data, current, previous, pairs) {
    const now = new Map(pairs),
      rename = new Map();
    const placed = new Set(data.filter((g) => g.id !== "inbox").flatMap((g) => g.items));
    const oldNames = new Set(data.flatMap((g) => g.items));
    const provisional = new Set();
    for (const [id, old] of previous) {
      const name = now.get(id);
      if (!name || name === old || !oldNames.has(old) || placed.has(name)) continue;
      rename.set(old, name);
      provisional.add(name);
    }
    for (const g of data) {
      if (g.id === "inbox") g.items = g.items.filter((n) => !provisional.has(n));
      g.items = g.items.map((n) => rename.get(n) || n);
    }
    return reconcile(data, current, pairs);
  }
  function move(groups, name, id, before) {
    if (name === before) return;
    const dest = groups.find((g) => g.id === id);
    if (!dest) return;
    for (const g of groups) g.items = g.items.filter((n) => n !== name);
    const i = dest.items.indexOf(before);
    dest.items.splice(i < 0 ? dest.items.length : i, 0, name);
  }
  const css = `
  #settings-section-external-extensions .mref-stack {display:flex!important;flex-direction:column!important;gap:.375rem}
  .mref-notice {padding:.75rem;color:var(--foreground);background:var(--secondary);border-radius:.5rem}
  .mref-bar,.mref-head {grid-column:1 / -1}
  .mref-bar,.mref-head,.mref-tools {font-size:12px;color:var(--foreground);min-width:0}
  .mref-bar,.mref-head {border:1px solid var(--border);border-radius:14px;box-shadow:var(--mp-lift,0 2px 5px #172f2b0d);background:var(--mp-silk,var(--card))}
  .mref-bar {order:-1;padding:10px;display:grid;gap:8px;margin-bottom:2px}
  .mref-line,.mref-head,.mref-tools {display:flex;align-items:center;gap:5px}
  .mref-line {flex-wrap:wrap}
  .mref-io[hidden]{display:none!important}
  .mref-bar :is(input,select,button),.mref-head button,.mref-tools :is(button,select) {font:inherit;color:inherit;border-radius:9px;min-height:32px;padding:4px 8px;cursor:pointer}
  .mref-bar :is(input,select,button),.mref-tools select {background:var(--card);border:1px solid var(--border)}
  .mref-bar input {flex:1;min-width:88px;width:100%;cursor:text;box-shadow:var(--mp-well)}
  .mref-line:empty{display:none}
  .mref-line small {font-size:11px;color:var(--muted-foreground);margin-left:auto}
  .mref-bar .mref-main {background:var(--primary);color:var(--primary-foreground)}
  .mref-head {padding:3px 6px;margin-top:4px}
  .mref-head:not(.mref-fold) {background:var(--mp-mint,var(--accent));color:var(--accent-foreground)}
  .mref-head .mref-toggle {display:flex;align-items:center;gap:7px;flex:1;min-width:0;text-align:left;font-weight:600}
  .mref-toggle span {overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .mref-toggle b {font-size:11px;background:var(--card);color:var(--foreground);padding:2px 7px;border-radius:20px}
  .mref-toggle svg {flex:none}
  .mref-tools {flex-direction:column;justify-content:center;max-width:31%;gap:0}
  .mref-tools select {width:100%;font-size:11px;max-width:110px}
  .mref-tools button {padding:3px 6px;min-width:26px}
  .mref-grip {cursor:grab;user-select:none;padding:5px}
  .mref-folder-grip {cursor:grab;touch-action:none;user-select:none;-webkit-touch-callout:none;display:grid;place-items:center;width:32px;height:34px;font-size:19px;color:var(--primary)}
  .mref-folder-grip:active {cursor:grabbing}
  .mref-head.mref-moving {outline:1px dashed var(--primary);opacity:.65}
  .mref-before {box-shadow:0 -3px var(--primary)!important}
  .mref-after {box-shadow:0 3px var(--primary)!important}
  .mref-head:has(.mref-step){flex-wrap:wrap}
  .mref-head .mref-step {min-width:32px}
  .mref-head .mref-step:disabled {opacity:.32}
  .mref-head:has(.mref-step) .mref-toggle {min-width:min(135px,65%)}
  .mref-head button:hover,.mref-tools button:hover,.mref-bar button:not(.mref-main):hover {background:var(--accent);color:var(--accent-foreground)}
  .mref-tools button:disabled {opacity:.32;cursor:default}
  .mref-drop {outline:2px dashed var(--primary);outline-offset:-2px}
  .mref-row.mref-drop {box-shadow:inset 0 3px var(--primary)}
  .mref-hidden {display:none!important}
  .mref-error {color:var(--destructive)!important}
  @media(pointer:coarse){.mref-grip{display:none}.mref-tools button{min-width:32px}}
  `;
  function el(tag, cls = "", text = "") {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
  }
  function button(text, label, fn, cls = "") {
    const b = el("button", cls, text);
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    b.onclick = fn;
    return b;
  }
  function select(label, options, fn) {
    const s = el("select");
    s.setAttribute("aria-label", label);
    s.title = label;
    for (const [value, text] of options) s.add(new Option(text, value));
    s.onchange = () => fn(s.value);
    return s;
  }
  const style = el("style", "", css);
  document.head.append(style);
  let list,
    bar,
    query,
    filter,
    status,
    form,
    rows = [],
    groups = [],
    loaded = false,
    stopped = false;
  let folded = new Set(),
    drag = null,
    dropping = null,
    queue = Promise.resolve(),
    editing = false;
  let last = "",
    failed = false,
    revision = 0;
  const names = () => rows.map((r) => r.name);
  let retryTimer,
    checking = false;
  function clearSyncWarning() {
    window.clearTimeout(retryTimer);
    bar?.querySelector(".mref-sync-retry")?.remove();
  }
  function note(text, error = false) {
    clearSyncWarning();
    if (status) {
      status.textContent = text;
      status.classList.toggle("mref-error", error);
    }
  }
  const temporary = new Set();
  const filtered = () => query.value.trim() !== "" || filter.value !== "all";
  const currentFolds = () => (filtered() ? temporary : folded);
  const restore = (data, open) =>
    new Set(data.filter((g) => !Array.isArray(open) || !open.includes(g.id)).map((g) => g.id));
  function foldAll(close) {
    const set = currentFolds();
    set.clear();
    if (close) for (const g of groups) set.add(g.id);
    if (!filtered()) save();
    render();
  }

  // Keep the 1.2 keys. Compare the full storage snapshot, including older clients' writes.
  let base = null,
    pending = null,
    expected = null,
    conflict = false,
    links = [];
  const fingerprint = (v) =>
    JSON.stringify([
      Array.isArray(v.foldersV1) ? v.foldersV1.map((g) => [g?.id, g?.label, g?.items]) : v.foldersV1,
      v.openV1,
      v.linksV1,
      v.writeV1,
    ]);
  const tooLarge = new Error("storage-limit");
  function warn(action, error) {
    // Do not include response bodies, local filenames or extension names.
    const category =
      error === tooLarge
        ? "size"
        : error?.name === "AbortError"
          ? "timeout"
          : error?.name === "SyntaxError"
            ? "format"
            : error?.name === "TypeError"
              ? "network/type"
              : Number.isInteger(error?.status)
                ? "HTTP " + error.status
                : (String(error?.message || "").match(/\b(?:401|403|404|413|429|5\d\d)\b/) || [])[0] ||
                  "invalid or unavailable";
    console.warn("[확장 정리함]", action, category);
  }
  function uid() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return "f" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  const validName = (s) => typeof s === "string" && s.trim() && s.length <= 200;
  function validate(data, open) {
    const ids = new Set(),
      labels = new Set(),
      items = new Set();
    if (!Array.isArray(data) || !data.length || data.length > 200) throw Error();
    for (const g of data) {
      if (
        !g ||
        typeof g.id !== "string" ||
        !/^[a-z0-9_-]{1,80}$/i.test(g.id) ||
        ids.has(g.id) ||
        !validName(g.label) ||
        g.label.length > 36 ||
        labels.has(g.label) ||
        !Array.isArray(g.items)
      )
        throw Error();
      ids.add(g.id);
      labels.add(g.label);
      for (const n of g.items) {
        if (!validName(n) || items.has(n) || items.size >= 5000) throw Error();
        items.add(n);
      }
    }
    if (
      !ids.has("inbox") ||
      (open !== undefined &&
        (!Array.isArray(open) || open.length > data.length || open.some((id) => !ids.has(id))))
    )
      throw Error();
    return data.map(({ id, label, items }) => ({ id, label, items: [...items] }));
  }
  // The settings DOM in 2.5.3 exposes names only. Never persist the response or other extensions' code.
  let lastProbe = null,
    restricted = false;
  async function identityMap(previous, current) {
    const wanted = new Set(current);
    const known = new Set(previous.map((p) => p[1]));
    const missing = JSON.stringify(current.filter((n) => !known.has(n)).sort());
    if (missing === "[]") {
      lastProbe = null;
      return previous.filter(([, n]) => wanted.has(n));
    }
    if (restricted || lastProbe === missing || typeof marinara.fetch !== "function") return previous;
    lastProbe = missing;
    try {
      const timeout = new AbortController();
      const timer = setTimeout(() => timeout.abort(), 10000);
      let res;
      try {
        res = await marinara.fetch("/api/personal-extensions", {
          method: "GET",
          redirect: "error",
          cache: "no-store",
          signal: timeout.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      // Remote installations can restrict the list to admins. Keep using names and the dedicated storage API.
      if (res.status === 401 || res.status === 403) {
        restricted = true;
        return previous;
      }
      if (!res.ok) throw Object.assign(new Error(), { status: res.status });
      const pairs = (await res.json())
        .filter((x) => x.source !== "professor_mari" && wanted.has(x.name) && validName(x.id))
        .map((x) => [x.id, x.name]);
      if (
        pairs.length === wanted.size &&
        new Set(pairs.map((p) => p[1])).size === wanted.size &&
        new Map(pairs).size === wanted.size
      )
        return pairs;
      warn("확장 ID 목록 불일치", new Error());
    } catch (err) {
      warn("확장 ID 조회", err);
    }
    return previous;
  }
  async function adopt(raw, seq) {
    if (
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw) ||
      (raw.foldersV1 === undefined &&
        (base !== null ||
          Object.keys(raw).some((key) => key !== "linksV1") ||
          (raw.linksV1 !== undefined && !Array.isArray(raw.linksV1))))
    )
      throw Error("invalid storage");
    const current = names();
    const prev = Array.isArray(raw.linksV1)
      ? raw.linksV1.filter((p) => Array.isArray(p) && p.length === 2 && p.every(validName))
      : [];
    const data = raw.foldersV1 === undefined ? initial(current) : validate(raw.foldersV1, raw.openV1);
    const pairs = await identityMap(prev, current);
    if (loaded && (drag || sorting || form?.children.length)) return;
    if (stopped || seq !== revision || !list || JSON.stringify(current) !== JSON.stringify(names())) {
      if (!stopped && seq === revision && list && !loaded) load();
      return;
    }
    groups = resolveLayout(data, current, prev, pairs);
    links = pairs;
    folded = restore(groups, raw.openV1);
    base = fingerprint(raw);
    expected = null;
    pending = null;
    failed = conflict = false;
    loaded = true;
    render();
    if (!raw.foldersV1 || JSON.stringify(prev) !== JSON.stringify(pairs)) save();
    else note("동기화됨");
  }
  function snapshot() {
    return {
      foldersV1: groups.map(({ id, label, items }) => ({ id, label, items: [...items] })),
      openV1: groups.filter((g) => !folded.has(g.id)).map((g) => g.id),
    };
  }
  function save() {
    // Every queued change includes folder assignments, even after a failed fold-only update.
    pending = snapshot();
    ++revision;
    if (conflict) {
      note("다른 기기에서 변경됨 · 내보낸 뒤 서버본을 확인하세요", true);
      return;
    }
    failed = false;
    note("저장 중…");
    queue = queue.then(flush);
  }
  async function flush() {
    if (stopped || !pending || conflict) return;
    const draft = pending;
    try {
      const current = fingerprint(await marinara.storage.get());
      if (stopped) return;
      if (expected && current === expected) base = current;
      if (current !== base) {
        conflict = true;
        throw Error();
      }
      if (draft !== pending) return;
      const patch = { ...draft, linksV1: links, writeV1: uid() };
      validate(patch.foldersV1, patch.openV1);
      if (new TextEncoder().encode(JSON.stringify(patch)).length > 950000) throw tooLarge;
      expected = fingerprint(patch);
      await marinara.storage.patch(patch);
      const verified = fingerprint(await marinara.storage.get());
      if (verified !== expected) {
        conflict = true;
        throw Error();
      }
      base = verified;
      expected = null;
      if (pending === draft) {
        pending = null;
        failed = false;
        note("저장됨");
        bar?.querySelector(".mref-retry")?.remove();
      }
    } catch (err) {
      if (stopped) return;
      warn(conflict ? "저장 충돌" : "저장", err);
      failed = true;
      note(
        conflict
          ? "다른 기기에서 변경됨 · 내보낸 뒤 서버본을 확인하세요"
          : err === tooLarge
            ? "저장 용량 950KB 초과 · 내보낸 뒤 분류를 줄여 주세요"
            : "저장 실패 · 다시 저장해 주세요",
        true,
      );
      render();
    }
  }
  function load() {
    const seq = ++revision;
    loaded = false;
    queue = queue.then(async () => {
      if (stopped || seq !== revision || !list) return;
      try {
        await adopt(await marinara.storage.get(), seq);
      } catch (err) {
        if (seq !== revision || !list) return;
        warn("불러오기", err);
        note("불러오기 실패 · 원래 목록을 표시합니다", true);
        bar.querySelector(".mref-retry")?.remove();
        bar.append(button("다시 시도", "다시 시도", load, "mref-retry"));
      }
    });
  }
  function exportFile() {
    const out = { kind: "marinara-extension-folders", version: 1, ...snapshot() };
    const mounted = new Set(names());
    for (const g of out.foldersV1) g.items = g.items.filter((n) => mounted.has(n));
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
    const a = el("a");
    a.href = url;
    a.download = "extension-folders.json";
    a.hidden = true;
    document.body.append(a);
    try {
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }
  function askInline(message, label, apply) {
    const cancel = button("취소", "취소", () => form.replaceChildren());
    form.replaceChildren(
      el("span", "", message),
      cancel,
      button(
        label,
        label,
        () => {
          form.replaceChildren();
          apply();
        },
        "mref-main",
      ),
    );
    cancel.focus({ preventScroll: true });
    form.scrollIntoView({ block: "nearest" });
  }
  let picker = null;
  function importFile() {
    picker?.remove();
    const file = el("input");
    picker = file;
    file.hidden = true;
    const release = () => {
      file.remove();
      if (picker === file) picker = null;
    };
    file.oncancel = release;
    file.type = "file";
    file.accept = ".json,application/json";
    const owner = bar;
    file.onchange = async () => {
      const f = file.files?.[0];
      release();
      if (!f) return;
      try {
        if (f.size > 2000000) throw Error();
        const obj = JSON.parse(await f.text());
        if (obj.kind !== "marinara-extension-folders" || obj.version !== 1 || !Array.isArray(obj.openV1))
          throw Error();
        const data = validate(obj.foldersV1, obj.openV1);
        if (stopped || bar !== owner || conflict) return;
        askInline(
          data.length + "개 폴더로 현재 분류와 순서를 바꿀까요? 설치된 확장만 이름으로 연결됩니다.",
          "가져오기 확인",
          () => {
            if (stopped || bar !== owner || conflict) return;
            groups = reconcile(data, names());
            folded = restore(groups, obj.openV1);
            form.replaceChildren();
            query.value = "";
            filter.value = "all";
            temporary.clear();
            save();
            render();
          },
        );
      } catch (err) {
        if (stopped || bar !== owner) return;
        warn("가져오기", err);
        note("파일 형식 또는 크기를 확인해 주세요", true);
      }
    };
    document.body.append(file);
    try {
      file.click();
    } catch (err) {
      release();
      warn("파일 선택", err);
      note("파일 선택에 실패했습니다", true);
    }
  }
  function edit(g, remove = false) {
    form.replaceChildren();
    const input = el("input");
    input.maxLength = 36;
    input.placeholder = "폴더 이름";
    input.value = g?.label || "";
    const cancel = () => form.replaceChildren();
    if (remove) form.append(el("span", "", g.label + " 폴더만 삭제하고 확장을 미분류로 옮길까요?"));
    else form.append(input);
    const ok = button(
      remove ? "삭제" : "저장",
      remove ? "폴더 삭제 확인" : "폴더 이름 저장",
      () => {
        if (remove) {
          groups.find((x) => x.id === "inbox").items.push(...g.items);
          groups = groups.filter((x) => x !== g);
        } else {
          const label = input.value.trim();
          if (!label || groups.some((x) => x !== g && x.label === label)) {
            note("다른 폴더 이름을 입력하세요", true);
            input.focus();
            return;
          }
          if (g) g.label = label;
          else if (groups.length >= 200) {
            note("최대 200개까지 만들 수 있어요", true);
            return;
          } else
            groups.splice(groups.length - Number(groups.at(-1)?.id === "inbox"), 0, {
              id: uid(),
              label,
              items: [],
            });
        }
        cancel();
        save();
        render();
      },
      "mref-main",
    );
    const cancelBtn = button("취소", "취소", cancel);
    form.append(cancelBtn, ok);
    if (remove) cancelBtn.focus({ preventScroll: true });
    input.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        ok.click();
      }
      if (e.key === "Escape") cancel();
    };
    if (!remove) {
      input.focus();
      input.select();
    }
    form.scrollIntoView({ block: "nearest" });
  }
  function toolbar() {
    bar = el("div", "mref-bar");
    list.append(bar);
    const top = el("div", "mref-line"),
      line = el("div", "mref-line");
    status = el("small", "", "불러오는 중…");
    status.setAttribute("role", "status");
    query = el("input");
    query.type = "search";
    query.placeholder = "확장 이름 검색";
    query.setAttribute("aria-label", query.placeholder);
    query.oninput = () => {
      temporary.clear();
      render();
    };
    filter = select(
      "활성 상태",
      [
        ["all", "전체"],
        ["on", "활성"],
        ["off", "비활성"],
      ],
      query.oninput,
    );
    top.append(query, filter);
    form = el("div", "mref-line");
    form.style.cssText = "flex-basis:100%";
    line.append(
      button("＋ 폴더", "새 폴더", () => edit(), "mref-main"),
      button("모두 펼치기", "모두 펼치기", () => foldAll(false)),
      button("모두 접기", "모두 접기", () => foldAll(true)),
      button("관리", "폴더 관리", () => {
        editing = !editing;
        form.replaceChildren();
        render();
      }),
      status,
    );
    const io = el("div", "mref-line mref-io");
    io.append(
      button("내보내기", "분류 내보내기", exportFile),
      button("가져오기", "분류 가져오기", importFile),
    );
    bar.append(top, line, io, form);
    io.hidden = true;
    bar.querySelectorAll("button").forEach((b) => (b.disabled = !failed));
  }
  function clearDrop() {
    dropping?.classList.remove("mref-drop");
    dropping = null;
  }
  let sorting = null;
  function reorder(g, index) {
    const from = groups.indexOf(g);
    if (from < 0 || index < 0 || index >= groups.length || from === index) return;
    groups.splice(from, 1);
    groups.splice(index, 0, g);
    save();
    render();
    Array.from(list.querySelectorAll(".mref-head"))
      .find((h) => h.dataset.mrefGroup === g.id)
      ?.scrollIntoView({ block: "nearest" });
  }
  function finishSort(commit = false) {
    const s = sorting;
    if (!s) return;
    sorting = null;
    cancelAnimationFrame(s.frame);
    s.head.classList.remove("mref-moving");
    s.mark?.classList.remove("mref-before", "mref-after");
    if (s.handle.hasPointerCapture(s.pointer)) s.handle.releasePointerCapture(s.pointer);
    if (commit && s.index != null) reorder(s.g, s.index);
  }
  function preview(s) {
    const hit = document.elementFromPoint(s.x, s.y)?.closest(".mref-head,.mref-row");
    const valid = hit && hit.parentElement === list && hit.dataset.mrefGroup !== s.g.id;
    const bounds = valid && hit.getBoundingClientRect();
    const after = valid && (hit.classList.contains("mref-row") || s.y >= bounds.top + bounds.height / 2);
    const target = valid ? groups.findIndex((g) => g.id === hit.dataset.mrefGroup) : -1;
    const index = target < 0 ? null : target + Number(after) - Number(groups.indexOf(s.g) < target);
    if (s.index === index) return;
    s.index = index;
    s.mark?.classList.remove("mref-before", "mref-after");
    s.mark = null;
    if (index == null || index === groups.indexOf(s.g)) return;
    const block = Array.from(list.children)
      .filter((n) => n.dataset.mrefGroup === hit.dataset.mrefGroup)
      .sort((a, b) => Number(a.style.order) - Number(b.style.order));
    s.mark = after ? block.at(-1) : block[0];
    s.mark?.classList.add(after ? "mref-after" : "mref-before");
  }
  function folderGrip(g, head) {
    const grip = el("span", "mref-folder-grip", "⠿");
    grip.title = g.label + " 폴더 순서 변경 · 위아래로 끌기";
    grip.oncontextmenu = (e) => e.preventDefault();
    grip.onpointerdown = (e) => {
      if (e.button !== 0 || sorting || drag || !e.isPrimary) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      let scroller = list.parentElement;
      while (
        scroller &&
        (!/auto|scroll/.test(getComputedStyle(scroller).overflowY) ||
          scroller.scrollHeight <= scroller.clientHeight)
      )
        scroller = scroller.parentElement;
      scroller ||= document.scrollingElement;
      const s = (sorting = {
        g,
        head,
        handle: grip,
        pointer: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        index: null,
      });
      head.classList.add("mref-moving");
      function tick() {
        if (sorting !== s) return;
        if (scroller) {
          const rect =
            scroller === document.scrollingElement || scroller === document.documentElement
              ? { top: 0, bottom: innerHeight }
              : scroller.getBoundingClientRect();
          const edge =
            s.y < Math.max(0, rect.top) + 32 ? -1 : s.y > Math.min(innerHeight, rect.bottom) - 32 ? 1 : 0;
          if (edge) {
            scroller.scrollTop += edge * 6;
            preview(s);
          }
        }
        s.frame = requestAnimationFrame(tick);
      }
      tick();
    };
    grip.onpointermove = (e) => {
      if (sorting?.pointer !== e.pointerId) return;
      sorting.x = e.clientX;
      sorting.y = e.clientY;
      preview(sorting);
    };
    grip.onpointerup = (e) => {
      if (sorting?.pointer !== e.pointerId) return;
      sorting.x = e.clientX;
      sorting.y = e.clientY;
      preview(sorting);
      finishSort(true);
    };
    grip.onlostpointercapture = grip.onpointercancel = (e) => {
      if (sorting?.pointer === e.pointerId) finishSort();
    };
    return grip;
  }
  function over(e) {
    if (!drag) return;
    const dest = e.target.closest(".mref-head,.mref-row");
    if (!dest) return;
    e.preventDefault();
    clearDrop();
    dropping = dest;
    dest.classList.add("mref-drop");
  }
  function drop(e) {
    if (!drag) return;
    const dest = e.target.closest(".mref-head,.mref-row");
    if (dest) {
      e.preventDefault();
      const pos = rows.find((r) => r.node === dest);
      relocate(drag, dest.dataset.mrefGroup, pos?.name);
    }
    drag = null;
    clearDrop();
  }
  function relocate(name, id, before) {
    move(groups, name, id, before);
    currentFolds().delete(id);
    save();
    render();
  }
  let menuKey;
  function tools(r, g, visible, i) {
    const prior = r.node.querySelector(":scope > .mref-tools");
    const prev = visible[i - 1]?.name,
      next = visible[i + 1]?.name;
    const sig = JSON.stringify([g.id, prev, next, r.name]) + menuKey;
    if (prior && prior.efSig === sig) return;
    prior?.remove();
    const box = el("div", "mref-tools"),
      line = el("div", "mref-line");
    box.efSig = sig;
    const handle = el("span", "mref-grip", "⠿");
    handle.title = "끌어서 폴더나 다른 확장 위에 놓기";
    handle.draggable = true;
    handle.ondragstart = (e) => {
      drag = r.name;
      e.dataTransfer.setData("text/plain", drag);
      e.dataTransfer.effectAllowed = "move";
    };
    handle.ondragend = () => {
      drag = null;
      clearDrop();
    };
    function swap(neighbor) {
      const items = groups.find((x) => x.id === g.id)?.items;
      if (!items) return;
      const a = items.indexOf(r.name),
        b = items.indexOf(neighbor);
      if (a < 0 || b < 0) return;
      [items[a], items[b]] = [items[b], items[a]];
      save();
      render();
    }
    const up = button("↑", r.name + " 위로", () => swap(prev));
    const down = button("↓", r.name + " 아래로", () => swap(next));
    up.disabled = !prev;
    down.disabled = !next;
    line.append(handle, up, down);
    const chooser = select(r.name + " 폴더 이동", [[g.id, g.label]], (id) => relocate(r.name, id));
    const populate = () => {
      if (chooser.options.length > 1) return;
      chooser.replaceChildren(...groups.map((x) => new Option(x.label, x.id)));
      chooser.value = g.id;
    };
    chooser.onfocus = chooser.onpointerdown = populate;
    if (groups.length <= 20) populate();
    chooser.value = g.id;
    box.append(line, chooser);
    r.node.append(box);
  }
  const hostOrders = new WeakMap();
  function resetRow(node) {
    node.classList.remove("mref-row", "mref-hidden", "mref-drop");
    const saved = hostOrders.get(node);
    if (saved) {
      node.style.setProperty("order", ...saved);
      hostOrders.delete(node);
    }
    delete node.dataset.mrefGroup;
    node.querySelector(":scope > .mref-tools")?.remove();
  }
  function render() {
    finishSort();
    if (!list || !loaded || stopped) return;
    list.querySelectorAll(":scope > .mref-head").forEach((e) => e.remove());
    bar.querySelectorAll("button:disabled").forEach((b) => (b.disabled = false));
    bar.querySelector('[aria-label="폴더 관리"]').textContent = editing ? "완료" : "관리";
    bar.querySelector(".mref-retry")?.remove();
    bar.querySelector(".mref-io").hidden = !editing && !failed;
    bar.querySelector('[aria-label="분류 가져오기"]').disabled = conflict;
    if (conflict)
      bar.append(
        button(
          "서버본 불러오기",
          "서버본 불러오기",
          () => {
            askInline("저장되지 않은 현재 분류를 버리고 서버본으로 돌아갈까요?", "서버본 확인", () => {
              pending = null;
              failed = conflict = false;
              detach();
              scan();
            });
          },
          "mref-retry",
        ),
      );
    else if (failed)
      bar.append(
        button(
          "다시 저장",
          "다시 저장",
          () => {
            save();
            render();
          },
          "mref-retry",
        ),
      );
    const byName = new Map(rows.map((r) => [r.name, r]));
    const q = query.value.trim().toLowerCase(),
      active = filter.value;
    let order = 0,
      count = 0;
    menuKey = JSON.stringify(groups.map((x) => [x.id, x.label]));
    for (const r of rows) {
      r.node.classList.remove("mref-row");
      r.node.classList.add("mref-hidden");
      delete r.node.dataset.mrefGroup;
    }
    for (const g of groups) {
      const visible = g.items
        .map((n) => byName.get(n))
        .filter(
          (r) => r && r.name.toLowerCase().includes(q) && (active === "all" || r.on === (active === "on")),
        );
      if (!visible.length && (q || active !== "all") && !editing) continue;
      count += visible.length;
      const set = currentFolds(),
        closed = set.has(g.id);
      const h = el("div", "mref-head" + (closed ? " mref-fold" : ""));
      h.style.order = String(order++);
      h.dataset.mrefGroup = g.id;
      const b = button(
        "",
        g.label + " " + visible.length + "개",
        () => {
          if (closed) set.delete(g.id);
          else set.add(g.id);
          if (!filtered()) save();
          render();
          Array.from(list.querySelectorAll(".mref-toggle"))
            .find((x) => x.parentElement.dataset.mrefGroup === g.id)
            ?.focus({ preventScroll: true });
        },
        "mref-toggle",
      );
      b.setAttribute("aria-expanded", String(!closed));
      b.innerHTML =
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 19V5a1 1 0 0 1 1-1h6l3 3h7a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M3 10h18"/></svg>';
      b.append(
        el("span", "", g.label),
        el("b", "", String(visible.length)),
        el("small", "", closed ? "›" : "⌄"),
      );
      h.append(folderGrip(g, h), b);
      if (editing) {
        const i = groups.indexOf(g);
        const up = button("↑", g.label + " 폴더 위로", () => reorder(g, i - 1), "mref-step");
        const down = button("↓", g.label + " 폴더 아래로", () => reorder(g, i + 1), "mref-step");
        up.disabled = i === 0;
        down.disabled = i === groups.length - 1;
        h.append(up, down);
      }
      if (editing && g.id !== "inbox")
        h.append(
          button("수정", g.label + " 이름 수정", () => edit(g)),
          button("삭제", g.label + " 폴더 삭제", () => edit(g, true)),
        );
      list.append(h);
      if (closed) continue;
      for (const [index, r] of visible.entries()) {
        if (!hostOrders.has(r.node))
          hostOrders.set(r.node, [r.node.style.order, r.node.style.getPropertyPriority("order")]);
        r.node.style.order = String(order++);
        r.node.dataset.mrefGroup = g.id;
        r.node.classList.remove("mref-hidden");
        r.node.classList.add("mref-row");
        tools(r, g, visible, index);
      }
    }
    filter.options[0].textContent = "전체 " + rows.length;
    filter.options[1].textContent = "활성 " + rows.filter((r) => r.on).length;
    filter.options[2].textContent = "비활성 " + rows.filter((r) => !r.on).length;
    bar.querySelector(".mref-empty")?.remove();
    if (!count) bar.append(el("div", "mref-empty", "조건에 맞는 확장이 없습니다."));
  }
  let notice = null,
    roster = 0;
  // Only refresh identities when names actually change. Keep the mounted UI and filter state.
  async function probeNames(current, token) {
    const previous = links;
    const pairs = await identityMap(previous, current);
    if (stopped || token !== roster || !list || failed || conflict || previous !== links) return;
    if (JSON.stringify(pairs) === JSON.stringify(previous)) return;
    resolveLayout(groups, current, previous, pairs);
    links = pairs;
    save();
    render();
  }
  let waitingForLayout = false;
  function ensureLayout() {
    const layout = getComputedStyle(list);
    waitingForLayout = layout.display === "none";
    if (
      !waitingForLayout &&
      !/^(inline-)?grid$/.test(layout.display) &&
      (!/^(inline-)?flex$/.test(layout.display) || layout.flexDirection !== "column")
    )
      list.classList.add("mref-stack");
  }
  function detach() {
    clearSyncWarning();
    waitingForLayout = false;
    finishSort();
    roster++;
    lastProbe = null;
    picker?.remove();
    picker = null;
    notice?.remove();
    notice = null;
    if (!list) return;
    list.classList.remove("mref-stack");
    list.removeEventListener("dragover", over);
    list.removeEventListener("drop", drop);
    list.querySelectorAll(":scope > .mref-head").forEach((n) => n.remove());
    bar.remove();
    bar = query = filter = status = form = null;
    temporary.clear();
    rows.forEach((r) => resetRow(r.node));
    list = null;
    rows = [];
    last = "";
    drag = null;
    editing = false;
    clearDrop();
  }
  function scan() {
    if (stopped) return;
    const area = document.querySelector(target);
    const found = Array.from(area?.querySelectorAll('[role="group"][aria-label]') || []).flatMap((group) => {
      const node = group.parentElement,
        toggle = group.querySelector("button[aria-pressed]");
      return toggle && node && node !== area && node.parentElement && area.contains(node.parentElement)
        ? [
            {
              name: group.getAttribute("aria-label"),
              on: toggle.getAttribute("aria-pressed") === "true",
              node,
            },
          ]
        : [];
    });
    const parent = found[0]?.node.parentElement;
    const duplicate = new Set(found.map((r) => r.name)).size !== found.length;
    if (
      found.some((r) => r.node.parentElement !== parent || !validName(r.name)) ||
      duplicate ||
      found.length > 5000
    ) {
      detach();
      notice = el(
        "div",
        "mref-notice",
        duplicate
          ? "같은 이름의 확장이 있어 정리함을 일시 중지했습니다. 이름을 다르게 지정해 주세요."
          : "목록 구조나 크기를 지원하지 않아 원래 목록을 표시합니다.",
      );
      notice.setAttribute("role", "status");
      area.prepend(notice);
      return;
    }
    notice?.remove();
    notice = null;
    if (parent !== list || !bar?.isConnected) detach();
    if (!parent) return;
    if (!list) {
      list = parent;
      ensureLayout();
      toolbar();
      list.addEventListener("dragover", over);
      list.addEventListener("drop", drop);
      if (!failed && !pending) {
        loaded = false;
        load();
      } else note(conflict ? "다른 기기에서 변경됨" : failed ? "저장 실패" : "저장 중…", failed);
    }
    const key = JSON.stringify(found.map((r) => [r.name, r.on]));
    if (key === last && found.every((r, i) => rows[i]?.node === r.node)) return;
    const changed = JSON.stringify(names()) !== JSON.stringify(found.map((r) => r.name));
    const kept = new Set(found.map((r) => r.node));
    for (const r of rows) if (!kept.has(r.node)) resetRow(r.node);
    rows = found;
    last = key;
    if (loaded) {
      if (changed && !failed && !conflict)
        void probeNames(names(), ++roster).catch((err) => warn("이름 연결", err));
      reconcile(groups, names(), links);
      render();
    }
  }
  function refresh() {
    const safe = () =>
      list && loaded && !failed && !pending && !form.children.length && !drag && !sorting && !stopped;
    if (checking || !safe()) return;
    checking = true;
    const seq = revision;
    queue = queue.then(async () => {
      try {
        if (seq !== revision || !safe()) return;
        const raw = await marinara.storage.get();
        if (seq !== revision || !safe()) return;
        if (fingerprint(raw) !== base) await adopt(raw, seq);
        else if (bar.querySelector(".mref-sync-retry")) note("동기화됨");
      } catch (err) {
        if (seq !== revision || !safe()) return;
        warn("동기화", err);
        const first = !bar.querySelector(".mref-sync-retry");
        const code = String(err?.message || "").match(/\b(401|403|404|429|5\d\d)\b/)?.[1];
        const reason =
          code === "401"
            ? "로그인 확인"
            : code === "403" || code === "404"
              ? "확장 실행 승인 확인"
              : code === "429"
                ? "요청 제한"
                : code
                  ? "서버 오류 " + code
                  : err?.name === "TypeError"
                    ? "연결 확인"
                    : "저장소 확인";
        note("동기화 지연 · " + reason, true);
        bar.append(button("다시 확인", "동기화 다시 확인", refresh, "mref-sync-retry"));
        if (first && !["401", "403", "404", "429"].includes(code))
          retryTimer = window.setTimeout(refresh, 3000);
      } finally {
        checking = false;
      }
    });
  }
  let watch = null,
    root = null;
  function locate() {
    const next = document.querySelector(target);
    if (next === root) {
      if (list && waitingForLayout) ensureLayout();
      return;
    }
    watch?.disconnect();
    root = next;
    if (root) {
      watch = new MutationObserver((changes) => {
        if (
          changes.some(
            (c) =>
              !c.target.closest?.(".mref-bar,.mref-head,.mref-tools,.mref-notice") &&
              (c.type === "attributes" ||
                [...c.addedNodes, ...c.removedNodes].some(
                  (n) => n.nodeType === 1 && !n.matches(".mref-bar,.mref-head,.mref-tools,.mref-notice"),
                )),
          )
        )
          scan();
      });
      watch.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-pressed", "aria-label"],
      });
    }
    scan();
  }
  const timer = window.setInterval(locate, 500);
  const sync = window.setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  marinara.onCleanup(() => {
    stopped = true;
    watch?.disconnect();
    window.clearInterval(timer);
    watch = root = null;
    window.clearInterval(sync);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("online", refresh);
    detach();
    style.remove();
  });
  locate();
})();
