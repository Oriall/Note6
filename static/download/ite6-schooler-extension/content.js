(function () {
  "use strict";
  var SCORE_RE = /^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)$/;   // "21/30", "56/100"; không khớp ngày "2026/09/10"
  var KEY = "ite6_portal_url";

  // Quét mọi phần tử lá có nội dung dạng "điểm/tối đa". Mẫu số 30 = mini test, 100 = Kamatsu.
  function extract() {
    var mt = [], km = [];
    document.querySelectorAll("body *").forEach(function (el) {
      if (el.children.length || el.closest("#ite6-box")) return;
      var m = SCORE_RE.exec((el.textContent || "").trim());
      if (!m) return;
      var v = parseFloat(m[1].replace(",", ".")), max = Number(m[2]);
      if (max === 30 && v <= 30) mt.push(v);
      else if (max === 100 && v <= 100) km.push(v);
    });
    return { mt: mt, km: km };
  }

  function normalizeBase(u) {
    u = (u || "").trim().replace(/\/+$/, "");
    if (u && !/^https?:\/\//i.test(u)) u = "https://" + u;
    return u;
  }

  function getBase(cb, force) {
    chrome.storage.local.get(KEY, function (r) {
      var url = r[KEY];
      if (!url || force) {
        url = normalizeBase(prompt("Địa chỉ cổng IT-E6 (vd: http://127.0.0.1:5000 hoặc https://ite6.example.com):", url || "http://127.0.0.1:5000"));
        if (!url) return;
        var o = {}; o[KEY] = url; chrome.storage.local.set(o);
      }
      cb(url);
    });
  }

  // ---- Nút nổi ----
  var box = document.createElement("div");
  box.id = "ite6-box";
  box.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483647;font:500 13px system-ui,sans-serif;";
  var btn = document.createElement("button");
  btn.textContent = "Gửi điểm sang IT-E6";
  btn.title = "Chuột phải để đổi địa chỉ cổng IT-E6";
  btn.style.cssText = "padding:10px 16px;border:0;border-radius:8px;background:#0a8f6a;color:#fff;font:inherit;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);";
  var msg = document.createElement("div");
  msg.style.cssText = "margin-top:6px;padding:6px 10px;border-radius:6px;background:#222;color:#fff;display:none;max-width:260px;";
  box.append(btn, msg);
  document.body.appendChild(box);

  function say(t) { msg.textContent = t; msg.style.display = "block"; clearTimeout(say.t); say.t = setTimeout(function () { msg.style.display = "none"; }, 5000); }

  btn.addEventListener("click", function () {
    var d = extract();
    if (!d.mt.length && !d.km.length) {
      return say("Không thấy điểm nào. Hãy cuộn/mở đủ bảng điểm rồi thử lại.");
    }
    getBase(function (base) {
      var payload = btoa(JSON.stringify({ mt: d.mt, km: d.km }));
      window.open(base + "/tinh-diem-nhat#d=" + encodeURIComponent(payload), "_blank");
      say("Đã gửi " + d.mt.length + " mini test, " + d.km.length + " Kamatsu.");
    });
  });
  btn.addEventListener("contextmenu", function (e) { e.preventDefault(); getBase(function () { say("Đã lưu địa chỉ mới."); }, true); });
})();
