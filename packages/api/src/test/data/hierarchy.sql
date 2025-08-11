-- Établir la hiérarchie des classes CI pour les tests
-- ConfigurationItem (racine)
--   ├── Organization
--   ├── Location  
--   ├── Person
--   ├── Group
--   ├── ComputeNode (abstrait)
--   │   ├── Server
--   │   ├── VirtualMachine
--   │   └── ContainerInstance
--   ├── NetworkDevice
--   ├── StorageVolume
--   ├── ApplicationService
--   ├── DatabaseInstance
--   ├── BusinessService
--   ├── ServiceOffering
--   ├── Contract
--   └── License

-- ConfigurationItem est la racine (pas de parent)
UPDATE cmdb.ci_class SET parent_class_id = NULL WHERE name = 'ConfigurationItem';

-- Classes qui héritent directement de ConfigurationItem
UPDATE cmdb.ci_class 
SET parent_class_id = (SELECT class_id FROM cmdb.ci_class WHERE name = 'ConfigurationItem')
WHERE name IN (
  'Organization', 'Location', 'Person', 'Group',
  'ComputeNode', 'NetworkDevice', 'StorageVolume',
  'ApplicationService', 'DatabaseInstance', 'BusinessService',
  'ServiceOffering', 'Contract', 'License'
);

-- Classes qui héritent de ComputeNode
UPDATE cmdb.ci_class 
SET parent_class_id = (SELECT class_id FROM cmdb.ci_class WHERE name = 'ComputeNode')
WHERE name IN ('Server', 'VirtualMachine', 'ContainerInstance');