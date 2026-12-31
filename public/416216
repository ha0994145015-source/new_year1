
const $ = (id) => document.getElementById(id);

const views = [
  "loginView",
  "giftView",
  "adminView"
];

function showView(id) {
  views.forEach(view => {
    $(view).classList.toggle("hidden", view !== id);
  });
}

async function api(url, options = {}) {

  const response = await fetch(url, {
    credentials: "same-origin",

    ...options,

    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || "حدث خطأ غير متوقع."
    );
  }

  return data;
}
function renderGift(user) {

  $("guestName").textContent = user.display_name;

  $("personalMessage").textContent =
    user.message ||
    "بتمنالك سنة مليانة راحة ونجاح وأيام حلوة. خليك متذكر إنك بتستاهل كل الخير.";

  $("giftTitle").textContent =
    user.gift_title || "مفاجأة صغيرة";

  $("giftDescription").textContent =
    user.gift_description ||
    "كل سنة وأنت بخير، وإن شاء الله القادم أجمل.";

  $("giftReveal").classList.add("hidden");

  $("openGift").classList.remove("hidden");

  showView("giftView");
}
async function boot() {

  try {

    const data = await api("/api/me");

    if (data.admin) {

      showView("adminView");

      await loadUsers();

    } else if (data.loggedIn) {

      renderGift(data.user);

    } else {

      showView("loginView");

    }

  } catch {

    showView("loginView");

  }
}
$("loginForm").addEventListener("submit", async event => {

  event.preventDefault();

  $("loginError").textContent = "";

  try {

    const data = await api("/api/login", {

      method: "POST",

      body: JSON.stringify({

        username: $("username").value.trim(),

        password: $("password").value

      })

    });

    $("password").value = "";

    if (data.admin) {

      showView("adminView");

      await loadUsers();

    } else {

      const me = await api("/api/me");

      renderGift(me.user);

    }

  } catch (error) {

    $("loginError").textContent = error.message;

  }

});
$("openGift").addEventListener("click", () => {

  $("giftReveal").classList.remove("hidden");

  $("openGift").classList.add("hidden");

  for (let i = 0; i < 24; i++) {

    const sparkle = document.createElement("span");

    sparkle.textContent = ["✦", "✧", "·"][i % 3];

    sparkle.style.cssText = `
      position: fixed;
      z-index: 10;
      left: ${Math.random() * 100}vw;
      top: ${Math.random() * 75}vh;
      color: #e8c77e;
      font-size: ${12 + Math.random() * 20}px;
      pointer-events: none;
      animation: fall ${1 + Math.random() * 1.5}s ease-out forwards;
    `;

    document.body.appendChild(sparkle);

    setTimeout(() => sparkle.remove(), 2600);

  }

});

const animationStyle = document.createElement("style");

animationStyle.textContent = `
@keyframes fall {
  to {
    transform: translateY(100px) rotate(160deg);
    opacity: 0;
  }
}
`;

document.head.appendChild(animationStyle);
async function logout() {

  await api("/api/logout", {
    method: "POST"
  });

  showView("loginView");

}

$("logout").addEventListener("click", logout);

$("adminLogout").addEventListener("click", logout);

function resetForm() {

  $("userForm").reset();

  $("editId").value = "";

  $("newUsername").disabled = false;

  $("newPassword").required = true;

  $("formTitle").textContent = "إضافة هدية جديدة";

  $("cancelEdit").classList.add("hidden");

}

$("cancelEdit").addEventListener("click", resetForm);
$("userForm").addEventListener("submit", async event => {

  event.preventDefault();

  $("adminError").textContent = "";

  const id = $("editId").value;

  const body = {

    username: $("newUsername").value.trim(),

    displayName: $("displayName").value.trim(),

    password: $("newPassword").value,

    message: $("message").value,

    giftTitle: $("giftTitleInput").value,

    giftDescription: $("giftDescriptionInput").value

  };

  try {

    if (id) {

      await api(`/api/admin/users/${id}`, {

        method: "PUT",

        body: JSON.stringify(body)

      });

      if (body.password) {

        await api(`/api/admin/users/${id}/password`, {

          method: "PUT",

          body: JSON.stringify({
            password: body.password
          })

        });

      }

    } else {

      await api("/api/admin/users", {

        method: "POST",

        body: JSON.stringify(body)

      });

    }

    resetForm();

    await loadUsers();

  } catch (error) {

    $("adminError").textContent = error.message;

  }

});

async function loadUsers() {

  const data = await api("/api/admin/users");

  const users = data.users;

  $("userCount").textContent = users.length;

  const list = $("usersList");

  list.replaceChildren();

  if (!users.length) {

    const message = document.createElement("p");

    message.className = "intro";

    message.textContent =
      "لسا ما أضفت أي هدية. ابدأ من النموذج فوق.";

    list.append(message);

    return;

  }

  users.forEach(user => {

    const row = document.createElement("div");

    row.className = "user-row";

    const info = document.createElement("div");

    const name = document.createElement("strong");

    name.textContent = user.display_name;

    const meta = document.createElement("small");

    meta.textContent =
      `@${user.username} · ${user.active ? "مفعّل" : "معطّل"}`;

    info.append(name, meta);

    const actions = document.createElement("div");

    actions.className = "row-actions";
    const edit = document.createElement("button");

    edit.textContent = "تعديل";

    edit.addEventListener("click", () => {

      $("editId").value = user.id;

      $("newUsername").value = user.username;

      $("newUsername").disabled = true;

      $("newPassword").value = "";

      $("newPassword").required = false;

      $("displayName").value = user.display_name;

      $("message").value = user.message;

      $("giftTitleInput").value = user.gift_title;

      $("giftDescriptionInput").value =
        user.gift_description;

      $("formTitle").textContent =
        "تعديل هدية " + user.display_name;

      $("cancelEdit").classList.remove("hidden");

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

    });
    const toggle = document.createElement("button");

    toggle.textContent =
      user.active ? "تعطيل" : "تفعيل";

    toggle.addEventListener("click", async () => {

      try {

        await api(`/api/admin/users/${user.id}`, {

          method: "PUT",

          body: JSON.stringify({

            displayName: user.display_name,

            message: user.message,

            giftTitle: user.gift_title,

            giftDescription: user.gift_description,

            active: !user.active

          })

        });

        await loadUsers();

      } catch (error) {

        alert(error.message);

      }

    });

    const remove = document.createElement("button");

    remove.textContent = "حذف";

    remove.className = "delete";

    remove.addEventListener("click", async () => {

      if (!confirm(`حذف هدية ${user.display_name}؟`)) {
        return;
      }

      try {

        await api(`/api/admin/users/${user.id}`, {
          method: "DELETE"
        });

        await loadUsers();

      } catch (error) {

        alert(error.message);

      }

    });

    actions.append(edit, toggle, remove);

    row.append(info, actions);

    list.append(row);

  });

}
boot();
