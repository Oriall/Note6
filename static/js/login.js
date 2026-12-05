(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  // Hien / an mat khau (co the dieu khien nhieu o cung luc)
  function setupToggle(btnId, iconId, inputIds) {
    var btn = $(btnId), icon = $(iconId);
    var inputs = inputIds.map($).filter(Boolean);
    if (!btn || !icon || !inputs.length) return;
    btn.addEventListener("click", function () {
      var show = inputs[0].type === "password";
      inputs.forEach(function (i) { i.type = show ? "text" : "password"; });
      icon.textContent = show ? "visibility_off" : "visibility";
      var label = show ? "Ẩn mật khẩu" : "Hiện mật khẩu";
      btn.title = label;
      btn.setAttribute("aria-label", label);
    });
  }

  // Canh bao Caps Lock
  function setupCaps(inputIds, alertId) {
    var alertEl = $(alertId);
    if (!alertEl) return;
    function check(e) {
      if (!e.getModifierState) return;
      alertEl.classList.toggle("is-visible", e.getModifierState("CapsLock"));
    }
    inputIds.map($).filter(Boolean).forEach(function (input) {
      input.addEventListener("keyup", check);
      input.addEventListener("keydown", check);
      input.addEventListener("blur", function () { alertEl.classList.remove("is-visible"); });
    });
  }

  // Trang thai dang gui: form van gui binh thuong len server
  function setupSubmit(formId, btnId, statusId) {
    var form = $(formId), btn = $(btnId), box = $(statusId);
    if (!form) return;
    form.addEventListener("submit", function () {
      if (box) box.classList.add("is-visible");
      if (btn) setTimeout(function () { btn.disabled = true; }, 0);
    });
  }

  setupToggle("togglePwd", "pwdEyeIcon", ["password"]);
  setupCaps(["password"], "capsAlert");
  setupSubmit("loginForm", "submitBtn", "authStatusBox");

  setupToggle("regTogglePwd", "regPwdEyeIcon", ["regPassword", "regConfirm"]);
  setupCaps(["regPassword", "regConfirm"], "regCapsAlert");
  setupSubmit("registerForm", "regSubmitBtn", "regStatusBox");

  // ---- Chuyen tab Dang nhap <-> Dang ky (khong reload trang) ----
  var panel = $("authPanel");
  if (panel) {
    var panes = { login: $("paneLogin"), register: $("paneRegister") };
    var firstField = { login: "staffId", register: "regMssv" };
    var titles = { login: "Đăng nhập | HUST IT-E6 Portal", register: "Đăng ký | HUST IT-E6 Portal" };
    var tabBtns = panel.querySelectorAll("button[data-tab]");

    function showTab(name, userAction) {
      Object.keys(panes).forEach(function (k) {
        if (panes[k]) panes[k].style.display = (k === name) ? "contents" : "none";
      });
      Array.prototype.forEach.call(tabBtns, function (b) {
        var on = b.dataset.tab === name;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      ["formTitle", "formSub", "formIcon"].forEach(function (id) {
        var el = $(id);
        if (el && el.dataset[name]) el.textContent = el.dataset[name];
      });
      document.title = titles[name];
      if (userAction) {
        // Giu URL khop voi tab dang mo (F5 van o dung tab)
        history.replaceState(null, "", panel.dataset[name + "Url"]);
        var f = $(firstField[name]);
        if (f) f.focus();
      }
    }

    Array.prototype.forEach.call(tabBtns, function (b) {
      b.addEventListener("click", function () { showTab(b.dataset.tab, true); });
    });
    Array.prototype.forEach.call(panel.querySelectorAll("a[data-tab-link]"), function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        showTab(a.dataset.tabLink, true);
      });
    });
  }

  // Khi quay lai bang nut Back (bfcache), khoi phuc trang thai nut
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    ["submitBtn", "regSubmitBtn"].forEach(function (id) { if ($(id)) $(id).disabled = false; });
    ["authStatusBox", "regStatusBox"].forEach(function (id) { if ($(id)) $(id).classList.remove("is-visible"); });
    ["password", "regPassword", "regConfirm"].forEach(function (id) { if ($(id)) $(id).value = ""; });
  });
})();