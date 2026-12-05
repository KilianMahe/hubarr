// SPDX-License-Identifier: AGPL-3.0-or-later
// Taille maximale des corps de requête (PT-NOIR-04, #230).
//
// La limite commune est basse : un anonyme ne peut faire analyser qu'un petit
// corps JSON (connexion, installation…). Seules les routes d'envoi de fichiers
// la relèvent ; elles exigent une session et un droit sur le service, vérifiés
// à `onRequest`, avant la lecture du corps. L'avatar (2 Mo) et l'import de
// réglages (64 Ko) déclarent leur propre limite.

/** Limite commune : 1 Mio, large pour tout corps JSON de l'interface. */
export const BODY_LIMIT = 1024 * 1024;

/** Fichiers `.torrent` et `.nzb` envoyés en base64 (plusieurs fichiers par envoi). */
export const UPLOAD_BODY_LIMIT = 20 * 1024 * 1024;
