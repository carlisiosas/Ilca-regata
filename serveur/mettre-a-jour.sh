#!/usr/bin/env bash
# Mise à jour du serveur après une nouvelle version du jeu sur GitHub :  bash mettre-a-jour.sh
set -e
cd "$(dirname "$0")"
git pull
npm install --omit=dev
pm2 restart regate
echo "Serveur à jour et redémarré."
