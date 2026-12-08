"""Sérialiseurs finances : mode de paiement par pays et calcul brut/net paie côté serveur."""
from rest_framework import serializers

from api.validators import calculer_bulletin_paie, obtenir_modes_paiement_pays
from etablissements.models import Etablissement
from finances.models import BulletinPaie, DepenseEnregistree, PaiementEnregistre


class PaiementEnregistreSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaiementEnregistre
        fields = "__all__"
        read_only_fields = ["id_etablissement", "paye_le"]

    def validate(self, attrs):
        etab_id = self.context.get("etablissement_id")
        etab = Etablissement.objects.filter(id=etab_id).first()
        apprenant = attrs.get("id_apprenant")
        if apprenant and str(apprenant.id_etablissement_id) != str(etab_id):
            raise serializers.ValidationError({"id_apprenant": "Apprenant hors de l'établissement actif."})
        if float(attrs.get("montant_htg", 0)) <= 0:
            raise serializers.ValidationError({"montant_htg": "Le montant doit être strictement positif."})
        mode = attrs.get("mode_paiement")
        if etab and mode not in obtenir_modes_paiement_pays(etab.code_pays):
            raise serializers.ValidationError(
                {"mode_paiement": f"Mode de paiement non disponible pour le pays {etab.code_pays}."}
            )
        return attrs


class DepenseEnregistreeSerializer(serializers.ModelSerializer):
    class Meta:
        model = DepenseEnregistree
        fields = "__all__"
        read_only_fields = ["id_etablissement"]

    def validate_montant_htg(self, valeur: float) -> float:
        if float(valeur) <= 0:
            raise serializers.ValidationError("Le montant de la dépense doit être > 0.")
        return valeur


class BulletinPaieSerializer(serializers.ModelSerializer):
    class Meta:
        model = BulletinPaie
        fields = "__all__"
        read_only_fields = [
            "id_etablissement",
            "montant_brut_htg",
            "montant_net_htg",
            "cree_le",
        ]

    def validate(self, attrs):
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        personnel = attrs.get("id_personnel")
        if personnel and str(personnel.id_etablissement_id) != str(etab_id):
            raise serializers.ValidationError({"id_personnel": "Employé hors de l'établissement actif."})

        base = attrs.get("salaire_base_htg", getattr(self.instance, "salaire_base_htg", 0.0))
        primes = attrs.get("primes_htg", getattr(self.instance, "primes_htg", 0.0))
        retenues = attrs.get("retenues_htg", getattr(self.instance, "retenues_htg", 0.0))
        if float(base) < 0 or float(primes) < 0 or float(retenues) < 0:
            raise serializers.ValidationError("Les montants de paie ne peuvent pas être négatifs.")

        calcul = calculer_bulletin_paie(base, primes, retenues)
        attrs["salaire_base_htg"] = calcul["salaire_base_htg"]
        attrs["primes_htg"] = calcul["primes_htg"]
        attrs["retenues_htg"] = calcul["retenues_htg"]
        attrs["montant_brut_htg"] = calcul["montant_brut_htg"]
        attrs["montant_net_htg"] = calcul["montant_net_htg"]
        return attrs
