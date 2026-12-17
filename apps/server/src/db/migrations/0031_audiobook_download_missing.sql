-- Téléchargements de livres audio disparus du client (#582) : restés
-- « en cours » avec le seul motif d'import `download_missing`, ils passent
-- en échec, motif `missing` (plus cherchés par la recherche planifiée).
UPDATE `audiobook_download` SET `state` = 'failed', `error` = 'missing' WHERE `state` = 'downloading' AND `import_error` = 'download_missing';
