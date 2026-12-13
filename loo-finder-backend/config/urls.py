from django.contrib import admin
from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def health_check(request):
    """Lightweight health probe that also verifies PostgreSQL/PostGIS connectivity."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1;")
            cursor.fetchone()
    except DatabaseError:
        return JsonResponse(
            {"status": "error", "database": "unavailable"},
            status=503,
        )
    return JsonResponse({"status": "ok", "database": "ok"}, status=200)


urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", health_check, name="health-check"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    # API v1 app routes (empty placeholders until Step 6)
    path("api/v1/accounts/", include("apps.accounts.urls")),
    path("api/v1/washrooms/", include("apps.washrooms.urls")),
    path("api/v1/visits/", include("apps.visits.urls")),
    path("api/v1/reviews/", include("apps.reviews.urls")),
    path("api/v1/leaderboard/", include("apps.leaderboard.urls")),
]
