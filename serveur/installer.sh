#!/usr/bin/env bash
# =====================================================================
# Installation du serveur multijoueur Régate ILCA sur un serveur Ubuntu (Oracle Cloud Always Free).
# À lancer UNE fois, depuis le dossier serveur du jeu :
#     bash installer.sh ton-nom.duckdns.org
# Ce script installe Node.js, PM2 (garde le serveur allumé), Caddy (https et wss:// automatiques),
# ouvre les ports 80 et 443 du pare-feu d'Ubuntu, puis démarre le serveur du jeu.
# =====================================================================
set -e
DOMAINE="$1"
if [ -z "$DOMAINE" ]; then echo "Il manque l'adresse. Exemple : bash installer.sh regate-ilca.duckdns.org"; exit 1; fi
cd "$(dirname "$0")"
export DEBIAN_FRONTEND=noninteractive

echo "== 1/5 Mises à jour et outils"
sudo apt-get update -y
sudo apt-get install -y curl git gnupg debian-keyring debian-archive-keyring apt-transport-https iptables-persistent netfilter-persistent

echo "== 2/5 Node.js 22 et PM2"
if ! command -v node >/dev/null || [ "$(node -v | cut -c2- | cut -d. -f1)" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo npm install -g pm2

echo "== 3/5 Caddy (certificat https gratuit, renouvelé tout seul)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y && sudo apt-get install -y caddy
fi

echo "== 4/5 Pare-feu d'Ubuntu : ports 80 et 443 ouverts (avant la règle qui refuse tout le reste)"
for PORT in 80 443; do
  if ! sudo iptables -C INPUT -p tcp -m state --state NEW --dport $PORT -j ACCEPT 2>/dev/null; then
    N=$(sudo iptables -L INPUT --line-numbers | awk '/REJECT/ {print $1; exit}')
    if [ -n "$N" ]; then sudo iptables -I INPUT "$N" -p tcp -m state --state NEW --dport $PORT -j ACCEPT
    else sudo iptables -A INPUT -p tcp -m state --state NEW --dport $PORT -j ACCEPT; fi
  fi
done
sudo netfilter-persistent save

echo "== 5/5 Serveur du jeu (redémarre tout seul, même après un redémarrage de la machine)"
npm install --omit=dev
pm2 delete regate >/dev/null 2>&1 || true
pm2 start serveur.js --name regate
pm2 save
sudo env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null
printf '%s {\n\treverse_proxy localhost:8080\n}\n' "$DOMAINE" | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo systemctl restart caddy

echo ""
echo "C'est fini. Vérifie dans ton navigateur : https://$DOMAINE (une phrase « serveur multijoueur en marche » doit s'afficher)."
echo "Adresse à mettre dans data/reseau.js du jeu : wss://$DOMAINE"
