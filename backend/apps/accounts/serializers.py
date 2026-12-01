from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()

PROFILE_FIELDS = ("target_role", "experience_level", "location")


class UserSerializer(serializers.ModelSerializer):
    """Public representation of the current user (GET/PATCH /api/auth/me/)."""

    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "role", *PROFILE_FIELDS, "date_joined")
        # Role changes are an admin operation, never self-service.
        read_only_fields = ("id", "email", "role", "date_joined")


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ("email", "password", "first_name", "last_name", *PROFILE_FIELDS)

    def validate_email(self, value):
        value = User.objects.normalize_email(value).lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        # Run Django's password validators against the would-be user
        # (so UserAttributeSimilarityValidator can compare with email/name).
        # Key failures under "password" so clients can show them on the field.
        try:
            validate_password(attrs["password"], user=User(**{k: v for k, v in attrs.items() if k != "password"}))
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        # Self-registration always yields a plain USER; elevation is admin-only.
        return User.objects.create_user(role=User.Role.USER, **validated_data)


def tokens_for(user) -> dict:
    refresh = LoginSerializer.get_token(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class LoginSerializer(TokenObtainPairSerializer):
    """
    POST {email, password} -> {access, refresh, user}.
    Adds `role` and `email` claims so the frontend can gate UI without an extra request.
    (Server-side checks always use the DB user, never these claims.)
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["email"] = user.email
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class AdminUserSerializer(serializers.ModelSerializer):
    """Admin view of an account. Only `role` and `is_active` are editable."""

    class Meta:
        model = User
        fields = (
            "id", "email", "first_name", "last_name", "role", "is_active",
            "target_role", "experience_level", "date_joined", "last_login",
        )
        read_only_fields = (
            "id", "email", "first_name", "last_name", "target_role", "experience_level", "date_joined", "last_login",
        )

    def validate(self, attrs):
        request = self.context["request"]
        if self.instance is not None and self.instance.pk == request.user.pk:
            # Prevent an admin from locking themselves (and possibly everyone) out.
            if attrs.get("role", self.instance.role) != User.Role.ADMIN or attrs.get("is_active", True) is False:
                raise serializers.ValidationError("You can't remove your own admin role or deactivate yourself.")
        return attrs
