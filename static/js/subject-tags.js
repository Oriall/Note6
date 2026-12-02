(function () {
  "use strict";

  var root = document.getElementById("contribute");
  if (!root) return;

  var URL_CREATE = root.dataset.subjectUrl;
  var csrf = document.querySelector('meta[name="csrf-token"]').content;

  function $(id) { return document.getElementById(id); }
  var wrap = $("subjectChoices");
  var addBtn = $("tagAddBtn");
  var box = $("tagNew");
  var input = $("tagInput");
  var createBtn = $("tagCreate");
  var cancelBtn = $("tagCancel");
  var err = $("tagError");
  var busy = false;

  // Cung quy tac so khop voi server: bo dau, khong phan biet hoa thuong
  function key(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }
  function chips() { return Array.prototype.slice.call(wrap.querySelectorAll(".choice")); }
  function findExact(k) {
    return chips().filter(function (c) { return key(c.dataset.name) === k; })[0];
  }
  function select(chip) { chip.querySelector("input").checked = true; }
  function setErr(msg) { err.textContent = msg || ""; }

  function updateUI() {
    var raw = input.value.trim();
    var k = key(raw);
    chips().forEach(function (c) {
      c.classList.toggle("is-hidden", !!k && key(c.dataset.name).indexOf(k) < 0);
    });
    var hit = k ? findExact(k) : null;
    createBtn.disabled = busy || !raw;
    createBtn.textContent = !raw ? "Tạo tag" : hit ? "Chọn \u201C" + hit.dataset.name + "\u201D" : "Tạo \u201C" + raw + "\u201D";
  }

  function openBox() {
    box.hidden = false;
    addBtn.hidden = true;
    input.value = "";
    setErr("");
    updateUI();
    input.focus();
  }
  function closeBox() {
    box.hidden = true;
    addBtn.hidden = false;
    input.value = "";
    setErr("");
    chips().forEach(function (c) { c.classList.remove("is-hidden"); });
  }

  function addChip(s) {
    var label = document.createElement("label");
    label.className = "choice";
    label.dataset.name = s.name;
    if (/^#[0-9a-f]{6}$/i.test(s.color || "")) label.style.setProperty("--dot", s.color);

    var radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "subject_id";
    radio.value = String(s.id);

    var span = document.createElement("span");
    var dot = document.createElement("i");
    dot.className = "tag-dot";
    span.appendChild(dot);
    span.appendChild(document.createTextNode(s.name));

    label.appendChild(radio);
    label.appendChild(span);
    wrap.insertBefore(label, addBtn);
    return label;
  }

  function submit() {
    var name = input.value.trim();
    if (!name || busy) return;

    var hit = findExact(key(name));
    if (hit) { select(hit); closeBox(); return; }

    busy = true;
    updateUI();
    setErr("");
    fetch(URL_CREATE, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf, "Accept": "application/json" },
      body: JSON.stringify({ name: name })
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = JSON.parse(t); } catch (e) { /* bo qua */ }
        return { status: r.status, data: d };
      });
    }).then(function (res) {
      busy = false;
      if (res.data && res.data.ok) {
        var s = res.data.subject;
        var chip = findExact(key(s.name)) || addChip(s);
        select(chip);
        closeBox();
      } else {
        setErr((res.data && res.data.error) || "Không tạo được tag (mã " + res.status + ").");
        updateUI();
      }
    }).catch(function () {
      busy = false;
      setErr("Mất kết nối tới máy chủ. Vui lòng thử lại.");
      updateUI();
    });
  }

  addBtn.addEventListener("click", openBox);
  cancelBtn.addEventListener("click", closeBox);
  createBtn.addEventListener("click", submit);
  input.addEventListener("input", function () { setErr(""); updateUI(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); submit(); }      // khong gui form luu de
    else if (e.key === "Escape") { e.preventDefault(); closeBox(); }
  });
})();