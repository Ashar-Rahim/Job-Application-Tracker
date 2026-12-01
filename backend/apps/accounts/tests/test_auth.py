from django.conf import settings
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

User = get_user_model()
PASSWORD = "S3cure-Passw0rd!"
COOKIE = settings.REFRESH_COOKIE["name"]
XHR = {"HTTP_X_REQUESTED_WITH": "XMLHttpRequest"}


class AuthFlowTests(APITestCase):
    def register(self, **overrides):
        payload = {
            "email": "Jane@Example.com",
            "password": PASSWORD,
            "first_name": "Jane",
            "target_role": "Backend Engineer",
            "experience_level": "MID",
            "location": "Berlin",
            **overrides,
        }
        return self.client.post(reverse("accounts:register"), payload, format="json")

    def login(self, email="jane@example.com", password=PASSWORD):
        return self.client.post(reverse("accounts:login"), {"email": email, "password": password}, format="json")

    def refresh(self, **extra):
        return self.client.post(reverse("accounts:refresh"), format="json", **{**XHR, **extra})

    def auth(self, access):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    def cookie(self, res):
        return res.cookies.get(COOKIE)

    # --- register -----------------------------------------------------------
    def test_register_returns_user_access_and_httponly_cookie(self):
        res = self.register()
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertEqual(res.data["user"]["email"], "jane@example.com")
        self.assertEqual(res.data["user"]["role"], "USER")
        self.assertIn("access", res.data)
        self.assertNotIn("refresh", res.data)  # never exposed to JS
        c = self.cookie(res)
        self.assertTrue(c.value)
        self.assertTrue(c["httponly"])
        self.assertEqual(c["path"], "/api/auth/")
        self.assertEqual(c["samesite"], "Lax")

    def test_register_cannot_self_assign_role(self):
        self.assertEqual(self.register(role="ADMIN").status_code, status.HTTP_201_CREATED)
        self.assertEqual(User.objects.get().role, User.Role.USER)

    def test_register_duplicate_email_case_insensitive(self):
        self.register()
        res = self.register(email="JANE@example.COM")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", res.data)

    def test_register_rejects_weak_password(self):
        res = self.register(password="password")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", res.data)  # field-keyed, not non_field_errors

    # --- login --------------------------------------------------------------
    def test_login_sets_cookie_and_role_claim(self):
        self.register()
        self.client.cookies.clear()
        res = self.login(email="JANE@EXAMPLE.COM")
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        self.assertEqual(res.data["user"]["email"], "jane@example.com")
        self.assertNotIn("refresh", res.data)
        self.assertTrue(self.cookie(res).value)
        self.assertEqual(AccessToken(res.data["access"])["role"], "USER")

    def test_login_wrong_password(self):
        self.register()
        self.assertEqual(self.login(password="nope").status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_ignores_stale_bearer_header(self):
        self.register()
        self.auth("garbage.token.value")
        self.assertEqual(self.login().status_code, status.HTTP_200_OK)

    # --- refresh via cookie --------------------------------------------------
    def test_refresh_with_cookie_rotates_and_blacklists(self):
        old = self.cookie(self.register()).value
        res = self.refresh()
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        self.assertIn("access", res.data)
        self.assertNotIn("refresh", res.data)
        new = self.cookie(res).value
        self.assertNotEqual(new, old)
        # Replay the old cookie -> rejected, and the cookie is cleared.
        self.client.cookies[COOKIE] = old
        replay = self.refresh()
        self.assertEqual(replay.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.cookie(replay).value, "")

    def test_refresh_cookie_requires_csrf_header(self):
        self.register()
        res = self.client.post(reverse("accounts:refresh"), format="json")  # no X-Requested-With
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_refresh_without_any_token(self):
        self.assertEqual(self.refresh().status_code, status.HTTP_401_UNAUTHORIZED)

    def test_refresh_body_fallback_for_non_browser_clients(self):
        token = self.cookie(self.register()).value
        self.client.cookies.clear()
        res = self.client.post(reverse("accounts:refresh"), {"refresh": token}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(self.cookie(res).value)

    # --- logout -------------------------------------------------------------
    def test_logout_blacklists_and_clears_cookie(self):
        data = self.register().data
        token = self.client.cookies[COOKIE].value
        self.auth(data["access"])
        res = self.client.post(reverse("accounts:logout"), **XHR)
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.cookie(res).value, "")
        self.client.cookies[COOKIE] = token
        self.assertEqual(self.refresh().status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_works_with_expired_access_token(self):
        self.register()
        self.auth("expired.or.invalid")
        res = self.client.post(reverse("accounts:logout"), **XHR)
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_logout_is_idempotent(self):
        self.register()
        self.client.post(reverse("accounts:logout"), **XHR)
        self.assertEqual(self.client.post(reverse("accounts:logout"), **XHR).status_code, 204)

    def test_logout_cookie_requires_csrf_header(self):
        self.register()
        self.assertEqual(self.client.post(reverse("accounts:logout")).status_code, status.HTTP_403_FORBIDDEN)

    def test_cannot_logout_another_users_token_via_body(self):
        self.register()
        victim = self.client.cookies[COOKIE].value
        self.client.cookies.clear()
        attacker = self.register(email="mallory@example.com").data
        self.client.cookies.clear()
        self.auth(attacker["access"])
        res = self.client.post(reverse("accounts:logout"), {"refresh": victim}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    # --- me -----------------------------------------------------------------
    def test_me_get_and_patch_profile(self):
        self.auth(self.register().data["access"])
        url = reverse("accounts:me")
        self.assertEqual(self.client.get(url).data["location"], "Berlin")
        res = self.client.patch(url, {"location": "Remote", "role": "ADMIN", "email": "x@y.z"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["location"], "Remote")
        self.assertEqual(res.data["role"], "USER")  # read-only
        self.assertEqual(res.data["email"], "jane@example.com")  # read-only

    def test_me_requires_auth(self):
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_rejects_put(self):
        self.auth(self.register().data["access"])
        self.assertEqual(self.client.put(reverse("accounts:me"), {}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
