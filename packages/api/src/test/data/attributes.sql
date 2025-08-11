-- Insérer les définitions d'attributs pour les tests

-- Attributs de base pour ConfigurationItem (hérités par toutes les classes)
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('ConfigurationItem'), 'created_by',     'string', FALSE, FALSE, 'Utilisateur ayant créé le CI'),
  (cmdb._cls('ConfigurationItem'), 'description',    'text',   FALSE, FALSE, 'Description détaillée du CI'),
  (cmdb._cls('ConfigurationItem'), 'criticality',    'string', FALSE, FALSE, 'Criticité (LOW, MEDIUM, HIGH, CRITICAL)'),
  (cmdb._cls('ConfigurationItem'), 'owner',          'ref',    FALSE, FALSE, 'Propriétaire (référence vers Person)'),
  (cmdb._cls('ConfigurationItem'), 'cost_center',    'string', FALSE, FALSE, 'Centre de coûts'),
  (cmdb._cls('ConfigurationItem'), 'tags',           'json',   FALSE, FALSE, 'Tags métadonnées (array)')
ON CONFLICT (class_id, name) DO NOTHING;

-- Foundation
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('Organization'), 'org_code',      'string', TRUE,  FALSE, 'Code unique organisation'),
  (cmdb._cls('Organization'), 'org_type',      'string', FALSE, FALSE, 'Type (BU, fournisseur, client)'),

  (cmdb._cls('Location'),     'address',       'text',   FALSE, FALSE, 'Adresse postale'),
  (cmdb._cls('Location'),     'city',          'string', FALSE, FALSE, 'Ville'),
  (cmdb._cls('Location'),     'country',       'string', FALSE, FALSE, 'Pays (ISO 3166-1 alpha-2)'),
  (cmdb._cls('Location'),     'latitude',      'numeric',FALSE, FALSE, 'Lat géographique'),
  (cmdb._cls('Location'),     'longitude',     'numeric',FALSE, FALSE, 'Lon géographique'),

  (cmdb._cls('Person'),       'email',         'string', TRUE,  FALSE, 'Courriel'),
  (cmdb._cls('Person'),       'phone',         'string', FALSE, FALSE, 'Téléphone'),

  (cmdb._cls('Group'),        'group_email',   'string', FALSE, FALSE, 'Alias courriel'),
  (cmdb._cls('Group'),        'manager',       'ref',    FALSE, FALSE, 'CI Person responsable')
ON CONFLICT (class_id, name) DO NOTHING;

-- ComputeNode (attributs communs)
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('ComputeNode'),  'manufacturer',  'string', FALSE, FALSE, 'Fabricant matériel'),
  (cmdb._cls('ComputeNode'),  'model',         'string', FALSE, FALSE, 'Modèle / SKU'),
  (cmdb._cls('ComputeNode'),  'serial_number', 'string', FALSE, FALSE, 'Numéro de série HW');

-- Server
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, units, description)
VALUES
  (cmdb._cls('Server'),       'fqdn',          'string', TRUE,  FALSE, NULL,
                             'Nom de domaine complet'),
  (cmdb._cls('Server'),       'ip_addresses',  'inet',   FALSE, TRUE,  NULL,
                             'Adresses IP'),
  (cmdb._cls('Server'),       'os_name',       'string', FALSE, FALSE, NULL,
                             'Système d''exploitation'),
  (cmdb._cls('Server'),       'os_version',    'string', FALSE, FALSE, NULL,
                             'Version OS'),
  (cmdb._cls('Server'),       'cpu_count',     'int',    FALSE, FALSE, 'cores',
                             'Nombre de cœurs CPU'),
  (cmdb._cls('Server'),       'memory_gb',     'numeric',FALSE, FALSE, 'GB',
                             'Mémoire RAM'),
  (cmdb._cls('Server'),       'disk_size_gb',  'numeric',FALSE, FALSE, 'GB',
                             'Stockage total'),
  (cmdb._cls('Server'),       'virtualization','string', FALSE, FALSE, NULL,
                             'Type hyperviseur (VMware, Hyper-V...)'),
  (cmdb._cls('Server'),       'cluster_name',  'string', FALSE, FALSE, NULL,
                             'Nom du cluster'),
  (cmdb._cls('Server'),       'datacenter',    'string', FALSE, FALSE, NULL,
                             'Centre de données');

-- VirtualMachine
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, units, description)
VALUES
  (cmdb._cls('VirtualMachine'),'vm_id',        'string', FALSE, FALSE, NULL,
                             'ID VM (UUID/GUID)'),
  (cmdb._cls('VirtualMachine'),'hostname',     'string', TRUE,  FALSE, NULL,
                             'Nom d''hôte'),
  (cmdb._cls('VirtualMachine'),'ip_addresses', 'inet',   FALSE, TRUE,  NULL,
                             'Adresses IP'),
  (cmdb._cls('VirtualMachine'),'os_name',      'string', FALSE, FALSE, NULL,
                             'Système d''exploitation'),
  (cmdb._cls('VirtualMachine'),'os_version',   'string', FALSE, FALSE, NULL,
                             'Version OS'),
  (cmdb._cls('VirtualMachine'),'cpu_count',    'int',    FALSE, FALSE, 'cores',
                             'Nombre de vCPU'),
  (cmdb._cls('VirtualMachine'),'memory_gb',    'numeric',FALSE, FALSE, 'GB',
                             'Mémoire RAM'),
  (cmdb._cls('VirtualMachine'),'disk_size_gb', 'numeric',FALSE, FALSE, 'GB',
                             'Stockage total'),
  (cmdb._cls('VirtualMachine'),'hypervisor',   'string', FALSE, FALSE, NULL,
                             'Type hyperviseur'),
  (cmdb._cls('VirtualMachine'),'tools_status', 'string', FALSE, FALSE, NULL,
                             'Statut des tools VM');

-- NetworkDevice
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('NetworkDevice'), 'device_type',   'string', FALSE, FALSE, 'Type (switch, router, firewall...)'),
  (cmdb._cls('NetworkDevice'), 'mgmt_ip',       'inet',   FALSE, FALSE, 'IP de management'),
  (cmdb._cls('NetworkDevice'), 'port_count',    'int',    FALSE, FALSE, 'Nombre de ports'),
  (cmdb._cls('NetworkDevice'), 'firmware',      'string', FALSE, FALSE, 'Version firmware'),
  (cmdb._cls('NetworkDevice'), 'vlan_support',  'bool',   FALSE, FALSE, 'Support VLAN');

-- ApplicationService
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('ApplicationService'), 'service_url',   'string', FALSE, FALSE, 'URL du service'),
  (cmdb._cls('ApplicationService'), 'service_port',  'int',    FALSE, FALSE, 'Port TCP/UDP'),
  (cmdb._cls('ApplicationService'), 'protocol',      'string', FALSE, FALSE, 'Protocole (HTTP, HTTPS, TCP...)'),
  (cmdb._cls('ApplicationService'), 'app_version',   'string', FALSE, FALSE, 'Version application'),
  (cmdb._cls('ApplicationService'), 'language',      'string', FALSE, FALSE, 'Langage / Runtime'),
  (cmdb._cls('ApplicationService'), 'config_files',  'json',   FALSE, FALSE, 'Fichiers de configuration'),
  (cmdb._cls('ApplicationService'), 'dependencies',  'json',   FALSE, FALSE, 'Dépendances externes');

-- DatabaseInstance
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, units, description)
VALUES
  (cmdb._cls('DatabaseInstance'), 'db_type',       'string', FALSE, FALSE, NULL,
                                 'Type (PostgreSQL, MySQL, Oracle...)'),
  (cmdb._cls('DatabaseInstance'), 'db_version',    'string', FALSE, FALSE, NULL,
                                 'Version SGBD'),
  (cmdb._cls('DatabaseInstance'), 'db_port',       'int',    FALSE, FALSE, NULL,
                                 'Port de connexion'),
  (cmdb._cls('DatabaseInstance'), 'db_size_gb',    'numeric',FALSE, FALSE, 'GB',
                                 'Taille de la base'),
  (cmdb._cls('DatabaseInstance'), 'instance_name', 'string', FALSE, FALSE, NULL,
                                 'Nom de l''instance'),
  (cmdb._cls('DatabaseInstance'), 'cluster_mode',  'bool',   FALSE, FALSE, NULL,
                                 'Mode cluster'),
  (cmdb._cls('DatabaseInstance'), 'backup_policy', 'string', FALSE, FALSE, NULL,
                                 'Politique de sauvegarde');

-- BusinessService
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('BusinessService'), 'service_owner', 'ref',    FALSE, FALSE, 'Propriétaire métier'),
  (cmdb._cls('BusinessService'), 'criticality',   'string', FALSE, FALSE, 'Criticité (LOW, MEDIUM, HIGH, CRITICAL)'),
  (cmdb._cls('BusinessService'), 'sla_target',    'numeric',FALSE, FALSE, 'SLA cible (% disponibilité)'),
  (cmdb._cls('BusinessService'), 'users_count',   'int',    FALSE, FALSE, 'Nombre d''utilisateurs'),
  (cmdb._cls('BusinessService'), 'business_hours','string', FALSE, FALSE, 'Heures d''ouverture');

-- Contract
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('Contract'), 'contract_number', 'string', FALSE, FALSE, 'Numéro de contrat'),
  (cmdb._cls('Contract'), 'vendor',          'string', FALSE, FALSE, 'Fournisseur'),
  (cmdb._cls('Contract'), 'start_date',      'date',   FALSE, FALSE, 'Date de début'),
  (cmdb._cls('Contract'), 'end_date',        'date',   FALSE, FALSE, 'Date de fin'),
  (cmdb._cls('Contract'), 'annual_cost',     'numeric',FALSE, FALSE, 'Coût annuel'),
  (cmdb._cls('Contract'), 'currency',        'string', FALSE, FALSE, 'Devise');

-- License
INSERT INTO cmdb.ci_attr_def
  (class_id, name, data_type, is_required, is_multi, description)
VALUES
  (cmdb._cls('License'), 'license_key',    'string', FALSE, FALSE, 'Clé de licence'),
  (cmdb._cls('License'), 'license_type',   'string', FALSE, FALSE, 'Type (per-user, per-CPU, site...)'),
  (cmdb._cls('License'), 'quantity',       'int',    FALSE, FALSE, 'Quantité achetée'),
  (cmdb._cls('License'), 'expiry_date',    'date',   FALSE, FALSE, 'Date d''expiration'),
  (cmdb._cls('License'), 'software_name',  'string', FALSE, FALSE, 'Nom du logiciel'),
  (cmdb._cls('License'), 'software_version','string',FALSE, FALSE, 'Version couverte');