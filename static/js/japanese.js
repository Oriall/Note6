(function () {
  "use strict";

  // ---- Cấu hình thang điểm & trọng số ----
  var MAX = { cc: 10, btvn: 10, mt: 30, km: 100, ck: 200 };
  var W = { cc: 0.1, onclass: 0.3, mid: 0.3, final: 0.3 };
  var PASS = 4.0;
  var GOALS = [4, 5, 6, 7, 8, 9, 10];
  var ASSUMED = 10;            // giá trị tạm tính khi để trống chuyên cần / BTVN
  var STORE_KEY = "ite6_nhat3_v2";

  var $ = function (s) { return document.querySelector(s); };

  // ---- Tiện ích ----
  function parse(raw, max) {
    var v = String(raw == null ? "" : raw).trim().replace(",", ".");
    if (v === "") return { empty: true };
    var n = Number(v);
    if (!isFinite(n) || n < 0 || n > max) return { invalid: true };
    return { value: n };
  }

  function fmt(n, d) {
    d = d == null ? 2 : d;
    return Number(n.toFixed(d)).toString();
  }

  // Làm tròn theo quy định: lấy 1 chữ số thập phân, rồi .0-.2 -> .0, .3-.7 -> .5, .8-.9 -> +1
  function roundTotal(x) {
    var r = Math.round(x * 10 + 1e-9) / 10;
    var i = Math.floor(r + 1e-9);
    var d = Math.round((r - i) * 10);
    if (d <= 2) return i;
    if (d <= 7) return i + 0.5;
    return i + 1;
  }

  function setErr(id, msg, input) {
    var el = document.querySelector('[data-err="' + id + '"]');
    if (el) el.textContent = msg || "";
    if (input) input.classList.toggle("is-invalid", !!msg);
  }

  function readField(input, max, errId, label) {
    var p = parse(input.value, max);
    setErr(errId, p.invalid ? label + " phải là số từ 0 đến " + max + "." : "", input);
    return p;
  }

  // Đọc vùng text mini test: "19/30 20/30, 25 ..." -> { values, errors }
  function parseMinitests(text) {
    var tokens = String(text || "").split(/[\s,;]+/).filter(Boolean);
    var values = [], errors = [];
    tokens.forEach(function (t) {
      var m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(t);
      if (!m) { errors.push(t + " (không đúng dạng)"); return; }
      if (m[2] != null && Number(m[2]) !== MAX.mt) { errors.push(t + " (mẫu số phải là " + MAX.mt + ")"); return; }
      var n = Number(m[1]);
      if (n > MAX.mt) { errors.push(t + " (vượt " + MAX.mt + ")"); return; }
      values.push(n);
    });
    return { values: values, errors: errors };
  }

  // ---- Lưu / khôi phục (chỉ tiện cho người dùng, lỗi thì bỏ qua) ----
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        cc: $("#cc").value, btvn: $("#btvn").value, mt: $("#mtText").value,
        km: Array.prototype.map.call(document.querySelectorAll("[data-km]"), function (i) { return i.value; }),
        tryFinal: $("#tryFinal").value
      }));
    } catch (e) { /* bỏ qua */ }
  }

  function restore() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { data = null; }
    if (!data) return;
    $("#cc").value = data.cc || "";
    $("#btvn").value = data.btvn || "";
    $("#mtText").value = data.mt || "";
    $("#tryFinal").value = data.tryFinal || "";
    (data.km || []).forEach(function (v, i) {
      var el = document.querySelectorAll("[data-km]")[i];
      if (el) el.value = v;
    });
  }

  // ---- Tính toán ----
  function totalWith(partial, final200) {
    return partial + W.final * (final200 / MAX.ck * 10);
  }

  function minFinalFor(partial, target) {
    for (var s = 0; s <= MAX.ck + 1e-9; s += 0.5) {
      if (roundTotal(totalWith(partial, s)) >= target) return s;
    }
    return null;
  }

  function setNeed(state, badgeText, badgeClass, numHtml, sub) {
    $("#needCard").dataset.state = state;
    var b = $("#needBadge");
    b.textContent = badgeText;
    b.className = "badge " + badgeClass;
    $("#needNum").innerHTML = numHtml;
    $("#needSub").textContent = sub;
  }

  function renderBreakdown(c) {
    var rows = [
      { name: "Chuyên cần (10%)", v: c.cc, assumed: c.ccAssumed },
      { name: "Điểm trên lớp (30%)", v: c.onclass, assumed: c.btvnAssumed, tag: "BTVN tạm 10" },
      { name: "Giữa kỳ Kamatsu (30%)", v: c.mid },
      { name: "Cuối kỳ (30%)", v: null, final: true }
    ];
    $("#breakdown").innerHTML = rows.map(function (r) {
      var val = r.v == null ? "chưa thi" : fmt(r.v) + ' <span>/ 10</span>';
      var pct = r.v == null ? 0 : Math.max(0, Math.min(100, r.v * 10));
      var tag = r.assumed ? "<em>" + (r.tag || "TẠM 10") + "</em>" : "";
      return '<div class="jp-row' + (r.final ? " jp-row--final" : "") + '">' +
        '<span class="jp-row__name">' + r.name + tag + "</span>" +
        '<span class="jp-row__val">' + val + "</span>" +
        '<div class="jp-row__bar"><div style="width:' + pct + '%"></div></div></div>';
    }).join("");
  }

  function clearResults(msg) {
    setNeed("empty", "CHỜ DỮ LIỆU", "badge--idle", "—", msg);
    $("#needNote").hidden = true;
    $("#partialVal").innerHTML = "—";
    $("#partialState").textContent = "—";
    $("#breakdown").innerHTML = "";
    $("#goalBody").innerHTML = '<tr><td colspan="3" class="muted">Chưa đủ dữ liệu.</td></tr>';
    $("#tryOut").textContent = "Nhập điểm giả định để xem tổng kết.";
  }

  function update() {
    save();

    var hasError = false;
    var cc = readField($("#cc"), MAX.cc, "cc", "Chuyên cần");
    var btvn = readField($("#btvn"), MAX.btvn, "btvn", "BTVN");
    if (cc.invalid || btvn.invalid) hasError = true;

    // Mini test: một vùng text
    var mtBox = $("#mtText");
    var mtParsed = parseMinitests(mtBox.value);
    var mts = mtParsed.values;
    if (mtParsed.errors.length) {
      hasError = true;
      setErr("mtText", "Không đọc được: " + mtParsed.errors.join(", ") + ".", mtBox);
    } else {
      setErr("mtText", "", mtBox);
    }

    var kms = [];
    document.querySelectorAll("[data-km]").forEach(function (input) {
      var p = readField(input, MAX.km, input.id, "Kamatsu");
      if (p.invalid) hasError = true;
      if (p.value != null) kms.push(p.value);
    });

    var tf = readField($("#tryFinal"), MAX.ck, "tryFinal", "Điểm cuối kỳ");
    if (tf.invalid) hasError = true;

    var mtMean = mts.length ? mts.reduce(function (a, b) { return a + b; }, 0) / mts.length : null;
    var kmMean = kms.length ? kms.reduce(function (a, b) { return a + b; }, 0) / kms.length : null;
    $("#mtAvg").innerHTML = mtMean == null ? "Chưa có điểm" :
      "Trung bình <b>" + fmt(mtMean) + " / " + MAX.mt + "</b> · " + mts.length + " bài";
    $("#kmAvg").innerHTML = kmMean == null ? "Chưa có điểm" :
      "Trung bình <b>" + fmt(kmMean) + " / 100</b> · " + kms.length + "/3 bài";

    if (hasError) return clearResults("Có ô nhập chưa hợp lệ. Hãy sửa các ô được đánh dấu đỏ.");
    if (mtMean == null || kmMean == null) {
      return clearResults("Nhập ít nhất 1 điểm mini test và 1 điểm Kamatsu.");
    }

    // Quy về thang 10
    var ccAssumed = cc.empty, btvnAssumed = btvn.empty;
    var cc10 = ccAssumed ? ASSUMED : cc.value;
    var btvn10 = btvnAssumed ? ASSUMED : btvn.value;
    var mt10 = mtMean / MAX.mt * 10;
    var onclass10 = (btvn10 + 2 * mt10) / 3;
    var mid10 = kmMean / MAX.km * 10;
    var partial = W.cc * cc10 + W.onclass * onclass10 + W.mid * mid10;

    renderBreakdown({ cc: cc10, onclass: onclass10, mid: mid10, ccAssumed: ccAssumed, btvnAssumed: btvnAssumed });
    $("#partialVal").innerHTML = fmt(partial) + ' <span>/ 7.00</span>';
    $("#partialState").textContent = "ĐÃ CÓ " + fmt(partial / 7 * 100, 0) + "% ĐIỂM TỐI ĐA CỦA 3 PHẦN";

    var notes = [];
    if (ccAssumed) notes.push("chuyên cần tạm tính 10/10");
    if (btvnAssumed) notes.push("BTVN tạm tính 10/10");
    if (kms.length < 3) notes.push("giữa kỳ mới lấy trung bình " + kms.length + "/3 bài Kamatsu");
    var noteEl = $("#needNote");
    noteEl.hidden = notes.length === 0;
    noteEl.textContent = notes.length ? "Ước lượng đang giả định: " + notes.join("; ") + ". Kết quả sẽ đổi khi bạn nhập đủ." : "";

    var need = minFinalFor(partial, PASS);
    if (need === null) {
      var best = roundTotal(totalWith(partial, MAX.ck));
      setNeed("fail", "KHÔNG ĐỦ", "badge--fail", "Chưa thể qua môn",
        "Dù cuối kỳ đạt 200/200, tổng kết cũng chỉ khoảng " + fmt(best, 1) + ".");
    } else if (need === 0) {
      setNeed("free", "ĐÃ ĐỦ ĐIỂM", "badge--ok", "0<small>/ 200</small>",
        "Với điểm hiện tại, dù cuối kỳ 0 điểm tổng kết vẫn đạt từ 4.0. Bạn vẫn cần đủ điều kiện dự thi.");
    } else {
      setNeed("ok", "CÓ THỂ QUA MÔN", "badge--ok", fmt(need, 1) + "<small>/ 200</small>",
        "Tương đương " + fmt(need / 20) + "/10 (" + fmt(need / MAX.ck * 100, 1) +
        "%) để tổng kết sau làm tròn đạt từ 4.0.");
    }

    $("#goalBody").innerHTML = GOALS.map(function (g) {
      var s = minFinalFor(partial, g);
      var label = g === PASS ? g.toFixed(1) + " (qua môn)" : g.toFixed(1);
      if (s === null) return '<tr><td>' + label + '</td><td class="is-no" colspan="2">Không thể đạt</td></tr>';
      if (s === 0) return '<tr class="is-done"><td>' + label + '</td><td class="is-ok" colspan="2">Đã đạt</td></tr>';
      return '<tr><td>' + label + '</td><td class="is-ok">' + fmt(s, 1) + ' / 200</td><td>' + fmt(s / 20) + ' / 10</td></tr>';
    }).join("");

    var out = $("#tryOut");
    if (tf.empty) {
      out.textContent = "Nhập điểm giả định để xem tổng kết.";
    } else {
      var raw = totalWith(partial, tf.value);
      var rounded = roundTotal(raw);
      out.innerHTML = "Tổng kết <strong>" + fmt(rounded, 1) + "</strong> (trước làm tròn " + fmt(raw) + ") · " +
        (rounded >= PASS ? "qua môn" : "chưa qua môn");
    }
  }
  // ---- Nhận dữ liệu từ extension Schooler (#d=base64) ----
  function importFromHash() {
    var m = /[#&]d=([^&]+)/.exec(location.hash);
    if (!m) return;
    try {
      var d = JSON.parse(atob(decodeURIComponent(m[1])));
      var num = function (x) { return typeof x === "number" && isFinite(x) && x >= 0; };
      var mt = (d.mt || []).filter(function (x) { return num(x) && x <= MAX.mt; });
      var km = (d.km || []).filter(function (x) { return num(x) && x <= MAX.km; }).slice(0, 3);
      if (mt.length) $("#mtText").value = mt.map(function (v) { return v + "/" + MAX.mt; }).join(" ");
      var kmInputs = document.querySelectorAll("[data-km]");
      kmInputs.forEach(function (el, i) { el.value = km[i] != null ? km[i] : ""; });
    } catch (e) { /* dữ liệu hỏng thì bỏ qua */ }
    history.replaceState(null, "", location.pathname + location.search);  // xoá hash
  }
  // ---- Khởi tạo ----
   restore();
  importFromHash();
  ["#cc", "#btvn", "#mtText", "#tryFinal"].forEach(function (s) { $(s).addEventListener("input", update); });
  document.querySelectorAll("[data-km]").forEach(function (el) { el.addEventListener("input", update); });
  update();
    // ---- Hướng dẫn extension: hiện địa chỉ cổng + nút sao chép ----
  var originEl = $("#jpOrigin"), copyBtn = $("#jpCopy");
  if (originEl) originEl.textContent = location.origin;
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var done = function (t) { copyBtn.textContent = t; setTimeout(function () { copyBtn.textContent = "Sao chép"; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(location.origin).then(function () { done("Đã chép"); }, function () { done("Chép thủ công"); });
    else done("Chép thủ công");
  });
})();