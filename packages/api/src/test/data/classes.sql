-- Insérer les classes de CI pour les tests
-- S'assurer que la classe racine existe avec la bonne configuration
INSERT INTO cmdb.ci_class (name, description, is_abstract)
VALUES
  ('ConfigurationItem', 'Racine de tous les CI (classe abstraite)', TRUE)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  is_abstract = EXCLUDED.is_abstract;

-- Insérer les autres classes
INSERT INTO cmdb.ci_class (name, description, is_abstract)
VALUES
  ('Organization',      'Entité organisationnelle',                 FALSE),
  ('Location',          'Site, bâtiment, salle, rack…',             FALSE),
  ('Person',            'Individu (contact, propriétaire)',         FALSE),
  ('Group',             'Équipe ou groupe de support',              FALSE),

  -- Compute
  ('ComputeNode',       'Nœud de calcul (abstrait)',                TRUE),
  ('Server',            'Serveur physique',                         FALSE),
  ('VirtualMachine',    'Machine virtuelle',                        FALSE),
  ('ContainerInstance', 'Conteneur (Docker, K8s)',                  FALSE),

  -- Infrastructure
  ('NetworkDevice',     'Équipement réseau (switch, FW)',           FALSE),
  ('StorageVolume',     'Volume ou LUN de stockage',                FALSE),

  -- Logiciel / données
  ('ApplicationService','Service applicatif (technique)',           FALSE),
  ('DatabaseInstance',  'Instance de base de données',              FALSE),

  -- Services & contrats
  ('BusinessService',   'Service métier (catalogue)',               FALSE),
  ('ServiceOffering',   'Offre de service consommable',             FALSE),
  ('Contract',          'Contrat ou maintenance',                   FALSE),
  ('License',           'Licence logicielle',                       FALSE)
ON CONFLICT (name) DO NOTHING;

-- Fonction helper pour récupérer l'ID d'une classe
CREATE OR REPLACE FUNCTION cmdb._cls(name text) 
RETURNS int 
LANGUAGE sql 
STABLE PARALLEL SAFE 
AS $$
  SELECT class_id FROM cmdb.ci_class WHERE cmdb.ci_class.name = $1
$$;