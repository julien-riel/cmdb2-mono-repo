-- Insérer les types de relations pour les tests
INSERT INTO cmdb.ci_rel_type
  (name,           src_class_id,           dst_class_id,
   cardinality,    is_directional,         description)
VALUES
  /* Hébergement & exécution --------------------------------------------------*/
  ('HostedOn',     cmdb._cls('Server'),         cmdb._cls('Location'),
                   '1:N',  TRUE,  'Un serveur est physiquement hébergé dans un lieu'),
  ('RunsOn',       cmdb._cls('ApplicationService'), cmdb._cls('Server'),
                   'N:M',  TRUE,  'Un service applicatif s''exécute sur un ou plusieurs serveurs'),
  ('RunsOn_VM',    cmdb._cls('VirtualMachine'), cmdb._cls('Server'),
                   'N:M',  TRUE,  'Une VM tourne sur un hôte physique'),

  /* Dépendances & connexions -------------------------------------------------*/
  ('DependsOn',    cmdb._cls('ConfigurationItem'), cmdb._cls('ConfigurationItem'),
                   'N:M',  TRUE,  'Le CI source dépend du CI cible'),
  ('ConnectedTo',  cmdb._cls('NetworkDevice'),  cmdb._cls('NetworkDevice'),
                   'N:M',  FALSE, 'Lien réseau bidirectionnel entre équipements'),
  ('Uses',         cmdb._cls('ApplicationService'), cmdb._cls('DatabaseInstance'),
                   'N:M',  TRUE,  'Le service applicatif consomme une base de données'),

  /* Composition / contenance -------------------------------------------------*/
  ('PartOf',       cmdb._cls('Location'),       cmdb._cls('Location'),
                   '1:N',  TRUE,  'Un emplacement fait partie d''un emplacement plus large'),
  ('Contains',     cmdb._cls('Location'),       cmdb._cls('ConfigurationItem'),
                   '1:N',  TRUE,  'Un lieu contient un ou plusieurs CI'),

  /* Possession & responsabilités --------------------------------------------*/
  ('OwnedBy',      cmdb._cls('ConfigurationItem'), cmdb._cls('Organization'),
                   '1:N',  TRUE,  'Le CI appartient à une organisation'),
  ('MaintainedBy', cmdb._cls('ConfigurationItem'), cmdb._cls('Group'),
                   '1:N',  TRUE,  'Le CI est maintenu par un groupe'),

  /* Services & offres --------------------------------------------------------*/
  ('ProvidedBy',   cmdb._cls('BusinessService'), cmdb._cls('ApplicationService'),
                   'N:M',  TRUE,  'Le service métier est fourni par un service applicatif'),
  ('ConsumedBy',   cmdb._cls('ServiceOffering'), cmdb._cls('Person'),
                   'N:M',  TRUE,  'L''offre de service est consommée par des utilisateurs'),

  /* Contrats & licences ------------------------------------------------------*/
  ('CoveredBy',    cmdb._cls('ConfigurationItem'), cmdb._cls('Contract'),
                   'N:M',  TRUE,  'Le CI est couvert par un contrat'),
  ('LicensedBy',   cmdb._cls('ApplicationService'), cmdb._cls('License'),
                   'N:M',  TRUE,  'Le service applicatif nécessite une licence'),

  /* Relations spécifiques au stockage ----------------------------------------*/
  ('StoredOn',     cmdb._cls('DatabaseInstance'), cmdb._cls('StorageVolume'),
                   'N:M',  TRUE,  'La base de données est stockée sur un volume'),
  ('MountedOn',    cmdb._cls('StorageVolume'), cmdb._cls('Server'),
                   'N:M',  TRUE,  'Le volume de stockage est monté sur un serveur'),

  /* Relations réseau ---------------------------------------------------------*/
  ('NetworkOf',    cmdb._cls('NetworkDevice'), cmdb._cls('Location'),
                   'N:M',  TRUE,  'L''équipement réseau appartient au réseau d''un lieu'),

  /* Relations organisationnelles ---------------------------------------------*/
  ('MemberOf',     cmdb._cls('Person'),        cmdb._cls('Group'),
                   'N:M',  TRUE,  'La personne est membre d''un groupe'),
  ('LocatedIn',    cmdb._cls('Group'),         cmdb._cls('Location'),
                   'N:M',  TRUE,  'Le groupe est situé dans un lieu'),

  /* Relations de conteneurisation -------------------------------------------*/
  ('RunsIn',       cmdb._cls('ContainerInstance'), cmdb._cls('Server'),
                   'N:M',  TRUE,  'Le conteneur s''exécute sur un serveur'),
  ('InstanceOf',   cmdb._cls('ContainerInstance'), cmdb._cls('ApplicationService'),
                   'N:M',  TRUE,  'Le conteneur est une instance d''un service applicatif');