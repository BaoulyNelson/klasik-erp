"""Sérialiseurs pédagogie avec contrôle de cohérence des notes et de l'appartenance tenant."""
from rest_framework import serializers

from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)


class ElementPedagogiqueSerializer(serializers.ModelSerializer):
    class Meta:
        model = ElementPedagogique
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class NoteEvaluationSerializer(serializers.ModelSerializer):
    class Meta:
        model = NoteEvaluation
        fields = "__all__"
        read_only_fields = ["id_etablissement", "enregistree_le"]

    def validate(self, attrs):
        if self.instance and self.instance.verrouillee:
            raise serializers.ValidationError("Cette évaluation est verrouillée et ne peut plus être modifiée.")
        note = attrs.get("note", getattr(self.instance, "note", 0))
        note_max = attrs.get("note_maximale", getattr(self.instance, "note_maximale", 20))
        if float(note) < 0 or float(note) > float(note_max):
            raise serializers.ValidationError({"note": f"La note doit être comprise entre 0 et {note_max}."})
        return attrs


class PresenceEnregistreeSerializer(serializers.ModelSerializer):
    class Meta:
        model = PresenceEnregistree
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class CreneauEmploiDuTempsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CreneauEmploiDuTemps
        fields = "__all__"
        read_only_fields = ["id_etablissement"]

    def validate(self, attrs):
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        for champ in ("id_unite", "id_element", "id_enseignant"):
            objet = attrs.get(champ)
            if objet and str(objet.id_etablissement_id) != str(etab_id):
                raise serializers.ValidationError({champ: "Ressource hors de l'établissement actif."})
        return attrs


class EntreeCahierTextesSerializer(serializers.ModelSerializer):
    class Meta:
        model = EntreeCahierTextes
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class EvenementCalendrierSerializer(serializers.ModelSerializer):
    class Meta:
        model = EvenementCalendrierAcademique
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
