from django.urls import path
from .views import chargers_nearby, vehicles

urlpatterns = [
    path("chargers/nearby/", chargers_nearby),
    path("vehicles/", vehicles),
]
