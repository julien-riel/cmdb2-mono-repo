#!/usr/bin/env node

/**
 * Script de génération de données d'exemple pour le CMDB
 *
 * Ce script crée un exemple d'infrastructure CMDB pour une petite entreprise
 * de développement logiciel avec des environnements Production, Staging et Development.
 * Il utilise le modèle EAV complet avec définitions d'attributs.
 */

const axios = require('axios');

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000/api';
const SKIP_JWT = process.env.SKIP_JWT === 'true';

// Configuration de l'authentification
const headers = {};
if (!SKIP_JWT && process.env.JWT_TOKEN) {
  headers.Authorization = `Bearer ${process.env.JWT_TOKEN}`;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers,
  timeout: 30000,
});

// Stockage des IDs créés pour les relations
const createdEntities = {
  environments: {},
  classes: {},
  relationTypes: {},
  cis: {},
};

/**
 * Fonction utilitaire pour les appels API avec gestion d'erreur
 */
async function apiCall(method, endpoint, data = null) {
  try {
    console.log(`${method.toUpperCase()} ${endpoint}`);
    const response = await api[method](endpoint, data);
    return response.data;
  } catch (error) {
    console.error(`Erreur lors de ${method.toUpperCase()} ${endpoint}:`);
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error(`Data:`, error.response.data);
    } else {
      console.error(error.message);
    }
    throw error;
  }
}

/**
 * 1. Créer les environnements
 */
async function createEnvironments() {
  console.log('\n=== RÉCUPÉRATION DES ENVIRONNEMENTS ===');

  try {
    const result = await apiCall('get', '/environments');
    result.data.forEach(env => {
      createdEntities.environments[env.name.toLowerCase()] = env.env_id;
    });
    console.log('Environnements disponibles:', createdEntities.environments);
  } catch (error) {
    console.log("Pas d'environnements trouvés, on continue sans");
  }
}

/**
 * 2. Créer les classes CI avec hiérarchie
 */
async function createClasses() {
  console.log('\n=== CRÉATION DES CLASSES ===');

  const classes = [
    // Classes de base (comme dans les données de test)
    { name: 'ConfigurationItem', description: 'Racine de tous les CI (classe abstraite)', is_abstract: true },

    // Organisation & personnes
    { name: 'Organization', description: 'Entité organisationnelle', is_abstract: false },
    { name: 'Location', description: 'Site, bâtiment, salle, rack…', is_abstract: false },
    { name: 'Person', description: 'Individu (contact, propriétaire)', is_abstract: false },
    { name: 'Group', description: 'Équipe ou groupe de support', is_abstract: false },

    // Compute
    { name: 'ComputeNode', description: 'Nœud de calcul (abstrait)', is_abstract: true },
    { name: 'Server', description: 'Serveur physique', is_abstract: false, parent: 'ComputeNode' },
    { name: 'VirtualMachine', description: 'Machine virtuelle', is_abstract: false, parent: 'ComputeNode' },
    { name: 'ContainerInstance', description: 'Conteneur (Docker, K8s)', is_abstract: false },

    // Infrastructure
    { name: 'NetworkDevice', description: 'Équipement réseau (switch, FW)', is_abstract: false },
    { name: 'StorageVolume', description: 'Volume ou LUN de stockage', is_abstract: false },

    // Logiciel / données
    { name: 'ApplicationService', description: 'Service applicatif (technique)', is_abstract: false },
    { name: 'DatabaseInstance', description: 'Instance de base de données', is_abstract: false },

    // Services & contrats
    { name: 'BusinessService', description: 'Service métier (catalogue)', is_abstract: false },
    { name: 'ServiceOffering', description: 'Offre de service consommable', is_abstract: false },
    { name: 'Contract', description: 'Contrat ou maintenance', is_abstract: false },
    { name: 'License', description: 'Licence logicielle', is_abstract: false },
  ];

  // Créer les classes dans l'ordre (parents d'abord)
  for (const classData of classes) {
    const payload = {
      name: classData.name,
      description: classData.description,
      is_abstract: classData.is_abstract,
    };

    if (classData.parent && createdEntities.classes[classData.parent]) {
      payload.parent_class_id = createdEntities.classes[classData.parent];
    }

    try {
      const result = await apiCall('post', '/classes', payload);
      createdEntities.classes[classData.name] = result.data.class_id;
      console.log(`✓ Classe créée: ${classData.name} (ID: ${result.data.class_id})`);
    } catch (error) {
      // Si la classe existe déjà, essayer de la récupérer
      if (error.response?.status === 409) {
        try {
          const existingClasses = await apiCall('get', '/classes');
          const existingClass = existingClasses.data.find(c => c.name === classData.name);
          if (existingClass) {
            createdEntities.classes[classData.name] = existingClass.class_id;
            console.log(`⚠ Classe existante utilisée: ${classData.name} (ID: ${existingClass.class_id})`);
          }
        } catch (e) {
          console.log(`⚠ Erreur récupération classe ${classData.name}:`, e.message);
        }
      } else {
        console.log(`⚠ Erreur création classe ${classData.name}:`, error.response?.data?.message || error.message);
      }
    }
  }
}

/**
 * 3. Créer les définitions d'attributs via l'API
 */
async function createAttributeDefinitions() {
  console.log("\n=== CRÉATION DES DÉFINITIONS D'ATTRIBUTS ===");

  const attributeDefinitions = {
    // Attributs de base pour ConfigurationItem (hérités par toutes les classes)
    ConfigurationItem: [
      {
        name: 'created_by',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Utilisateur ayant créé le CI',
      },
      {
        name: 'description',
        data_type: 'text',
        is_required: false,
        is_multi: false,
        description: 'Description détaillée du CI',
      },
      {
        name: 'criticality',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Criticité (LOW, MEDIUM, HIGH, CRITICAL)',
      },
      {
        name: 'owner',
        data_type: 'ref',
        is_required: false,
        is_multi: false,
        description: 'Propriétaire (référence vers Person)',
      },
      { name: 'cost_center', data_type: 'string', is_required: false, is_multi: false, description: 'Centre de coûts' },
      { name: 'tags', data_type: 'json', is_required: false, is_multi: false, description: 'Tags métadonnées (array)' },
    ],

    // Organization
    Organization: [
      {
        name: 'org_code',
        data_type: 'string',
        is_required: true,
        is_multi: false,
        description: 'Code unique organisation',
      },
      {
        name: 'org_type',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Type (BU, fournisseur, client)',
      },
    ],

    // Location
    Location: [
      { name: 'address', data_type: 'text', is_required: false, is_multi: false, description: 'Adresse postale' },
      { name: 'city', data_type: 'string', is_required: false, is_multi: false, description: 'Ville' },
      {
        name: 'country',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Pays (ISO 3166-1 alpha-2)',
      },
      {
        name: 'latitude',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        description: 'Latitude géographique',
      },
      {
        name: 'longitude',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        description: 'Longitude géographique',
      },
    ],

    // Person
    Person: [
      { name: 'email', data_type: 'string', is_required: true, is_multi: false, description: 'Courriel' },
      { name: 'phone', data_type: 'string', is_required: false, is_multi: false, description: 'Téléphone' },
    ],

    // Group
    Group: [
      { name: 'group_email', data_type: 'string', is_required: false, is_multi: false, description: 'Alias courriel' },
      { name: 'manager', data_type: 'ref', is_required: false, is_multi: false, description: 'CI Person responsable' },
    ],

    // ComputeNode (attributs communs)
    ComputeNode: [
      {
        name: 'manufacturer',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Fabricant matériel',
      },
      { name: 'model', data_type: 'string', is_required: false, is_multi: false, description: 'Modèle / SKU' },
      {
        name: 'serial_number',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Numéro de série HW',
      },
    ],

    // Server
    Server: [
      { name: 'fqdn', data_type: 'string', is_required: true, is_multi: false, description: 'Nom de domaine complet' },
      { name: 'ip_addresses', data_type: 'inet', is_required: false, is_multi: true, description: 'Adresses IP' },
      {
        name: 'os_name',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: "Système d'exploitation",
      },
      { name: 'os_version', data_type: 'string', is_required: false, is_multi: false, description: 'Version OS' },
      {
        name: 'cpu_count',
        data_type: 'int',
        is_required: false,
        is_multi: false,
        units: 'cores',
        description: 'Nombre de cœurs CPU',
      },
      {
        name: 'memory_gb',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        units: 'GB',
        description: 'Mémoire RAM',
      },
      {
        name: 'disk_size_gb',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        units: 'GB',
        description: 'Stockage total',
      },
      {
        name: 'virtualization',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Type hyperviseur (VMware, Hyper-V...)',
      },
      { name: 'cluster_name', data_type: 'string', is_required: false, is_multi: false, description: 'Nom du cluster' },
      {
        name: 'datacenter',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Centre de données',
      },
    ],

    // VirtualMachine
    VirtualMachine: [
      { name: 'vm_id', data_type: 'string', is_required: false, is_multi: false, description: 'ID VM (UUID/GUID)' },
      { name: 'hostname', data_type: 'string', is_required: true, is_multi: false, description: "Nom d'hôte" },
      { name: 'ip_addresses', data_type: 'inet', is_required: false, is_multi: true, description: 'Adresses IP' },
      {
        name: 'os_name',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: "Système d'exploitation",
      },
      { name: 'os_version', data_type: 'string', is_required: false, is_multi: false, description: 'Version OS' },
      {
        name: 'cpu_count',
        data_type: 'int',
        is_required: false,
        is_multi: false,
        units: 'cores',
        description: 'Nombre de vCPU',
      },
      {
        name: 'memory_gb',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        units: 'GB',
        description: 'Mémoire RAM',
      },
      {
        name: 'disk_size_gb',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        units: 'GB',
        description: 'Stockage total',
      },
      { name: 'hypervisor', data_type: 'string', is_required: false, is_multi: false, description: 'Type hyperviseur' },
      {
        name: 'tools_status',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Statut des tools VM',
      },
    ],

    // NetworkDevice
    NetworkDevice: [
      {
        name: 'device_type',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Type (switch, router, firewall...)',
      },
      { name: 'mgmt_ip', data_type: 'inet', is_required: false, is_multi: false, description: 'IP de management' },
      { name: 'port_count', data_type: 'int', is_required: false, is_multi: false, description: 'Nombre de ports' },
      { name: 'firmware', data_type: 'string', is_required: false, is_multi: false, description: 'Version firmware' },
      { name: 'vlan_support', data_type: 'bool', is_required: false, is_multi: false, description: 'Support VLAN' },
    ],

    // ApplicationService
    ApplicationService: [
      { name: 'service_url', data_type: 'string', is_required: false, is_multi: false, description: 'URL du service' },
      { name: 'service_port', data_type: 'int', is_required: false, is_multi: false, description: 'Port TCP/UDP' },
      {
        name: 'protocol',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Protocole (HTTP, HTTPS, TCP...)',
      },
      {
        name: 'app_version',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Version application',
      },
      { name: 'language', data_type: 'string', is_required: false, is_multi: false, description: 'Langage / Runtime' },
      {
        name: 'config_files',
        data_type: 'json',
        is_required: false,
        is_multi: false,
        description: 'Fichiers de configuration',
      },
      {
        name: 'dependencies',
        data_type: 'json',
        is_required: false,
        is_multi: false,
        description: 'Dépendances externes',
      },
    ],

    // DatabaseInstance
    DatabaseInstance: [
      {
        name: 'db_type',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Type (PostgreSQL, MySQL, Oracle...)',
      },
      { name: 'db_version', data_type: 'string', is_required: false, is_multi: false, description: 'Version SGBD' },
      { name: 'db_port', data_type: 'int', is_required: false, is_multi: false, description: 'Port de connexion' },
      {
        name: 'db_size_gb',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        units: 'GB',
        description: 'Taille de la base',
      },
      {
        name: 'instance_name',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: "Nom de l'instance",
      },
      { name: 'cluster_mode', data_type: 'bool', is_required: false, is_multi: false, description: 'Mode cluster' },
      {
        name: 'backup_policy',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: 'Politique de sauvegarde',
      },
    ],

    // BusinessService
    BusinessService: [
      {
        name: 'service_owner',
        data_type: 'ref',
        is_required: false,
        is_multi: false,
        description: 'Propriétaire métier',
      },
      {
        name: 'sla_target',
        data_type: 'numeric',
        is_required: false,
        is_multi: false,
        description: 'SLA cible (% disponibilité)',
      },
      {
        name: 'users_count',
        data_type: 'int',
        is_required: false,
        is_multi: false,
        description: "Nombre d'utilisateurs",
      },
      {
        name: 'business_hours',
        data_type: 'string',
        is_required: false,
        is_multi: false,
        description: "Heures d'ouverture",
      },
    ],
  };

  // Créer les attributs pour chaque classe
  for (const [className, classId] of Object.entries(createdEntities.classes)) {
    const attributes = attributeDefinitions[className];
    if (!attributes) {
      console.log(`Pas d'attributs définis pour la classe ${className}`);
      continue;
    }

    console.log(`\nCréation des attributs pour ${className}:`);
    for (const attr of attributes) {
      const payload = {
        name: attr.name,
        data_type: attr.data_type,
        is_required: attr.is_required || false,
        is_multi: attr.is_multi || false,
        description: attr.description,
      };

      if (attr.units) {
        payload.units = attr.units;
      }

      if (attr.allowed_values) {
        payload.allowed_values = attr.allowed_values;
      }

      try {
        const result = await apiCall('post', `/classes/${classId}/attributes`, payload);
        console.log(`  ✓ Attribut créé: ${attr.name} (${attr.data_type})`);
      } catch (error) {
        // Si l'attribut existe déjà, on continue
        if (error.response?.status === 409) {
          console.log(`  ⚠ Attribut existant: ${attr.name}`);
        } else {
          console.log(`  ⚠ Erreur création attribut ${attr.name}:`, error.response?.data?.message || error.message);
        }
      }
    }
  }
}

/**
 * 4. Créer les types de relations
 */
async function createRelationTypes() {
  console.log('\n=== CRÉATION DES TYPES DE RELATIONS ===');

  const relationTypes = [
    // Relations d'hébergement & exécution
    {
      name: 'HostedOn',
      description: 'Un serveur est physiquement hébergé dans un lieu',
      is_directional: true,
      cardinality: '1:N',
    },
    {
      name: 'RunsOn',
      description: "Un service applicatif s'exécute sur un ou plusieurs serveurs",
      is_directional: true,
      cardinality: 'N:M',
    },
    { name: 'RunsOn_VM', description: 'Une VM tourne sur un hôte physique', is_directional: true, cardinality: 'N:M' },

    // Dépendances & connexions
    { name: 'DependsOn', description: 'Le CI source dépend du CI cible', is_directional: true, cardinality: 'N:M' },
    {
      name: 'ConnectedTo',
      description: 'Lien réseau bidirectionnel entre équipements',
      is_directional: false,
      cardinality: 'N:M',
    },
    {
      name: 'Uses',
      description: 'Le service applicatif consomme une base de données',
      is_directional: true,
      cardinality: 'N:M',
    },

    // Relations de composition
    {
      name: 'PartOf',
      description: "Un emplacement fait partie d'un emplacement plus large",
      is_directional: true,
      cardinality: '1:N',
    },
    { name: 'Contains', description: 'Un lieu contient un ou plusieurs CI', is_directional: true, cardinality: '1:N' },

    // Relations de possession
    { name: 'OwnedBy', description: 'Le CI appartient à une organisation', is_directional: true, cardinality: '1:N' },
    { name: 'MaintainedBy', description: 'Le CI est maintenu par un groupe', is_directional: true, cardinality: '1:N' },

    // Relations de services
    {
      name: 'ProvidedBy',
      description: 'Le service métier est fourni par un service applicatif',
      is_directional: true,
      cardinality: 'N:M',
    },
    {
      name: 'ConsumedBy',
      description: "L'offre de service est consommée par des utilisateurs",
      is_directional: true,
      cardinality: 'N:M',
    },
  ];

  // D'abord récupérer tous les types de relations existants
  try {
    const existingTypes = await apiCall('get', '/relation-types');
    existingTypes.data.forEach(type => {
      createdEntities.relationTypes[type.name] = type.rel_type_id;
    });
    console.log('Types de relations existants récupérés:', Object.keys(createdEntities.relationTypes));
  } catch (error) {
    console.log('Erreur récupération types de relations existants:', error.message);
  }

  for (const relType of relationTypes) {
    if (createdEntities.relationTypes[relType.name]) {
      console.log(
        `⚠ Type de relation existant utilisé: ${relType.name} (ID: ${createdEntities.relationTypes[relType.name]})`,
      );
      continue;
    }

    try {
      const result = await apiCall('post', '/relation-types', relType);
      createdEntities.relationTypes[relType.name] = result.data.rel_type_id;
      console.log(`✓ Type de relation créé: ${relType.name} (ID: ${result.data.rel_type_id})`);
    } catch (error) {
      console.log(`⚠ Erreur création type relation ${relType.name}:`, error.response?.data?.message || error.message);
    }
  }
}

/**
 * 5. Créer les Configuration Items avec des attributs EAV
 */
async function createConfigurationItems() {
  console.log('\n=== CRÉATION DES CONFIGURATION ITEMS ===');

  const prodEnvId = createdEntities.environments['production'] || 4;
  const stagingEnvId = createdEntities.environments['staging'] || 3;
  const devEnvId = createdEntities.environments['development'] || 1;

  const cis = [
    // Organisations
    {
      name: 'TechCorp-SA',
      class: 'Organization',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'ORG-TECHCORP',
      attributes: {
        org_code: 'TECHCORP',
        org_type: 'BU',
      },
    },

    // Localisations
    {
      name: 'DC-Paris-01',
      class: 'Location',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'LOC-DC-PAR01',
      attributes: {
        address: '123 Rue de la Paix, 75001 Paris',
        city: 'Paris',
        country: 'FR',
      },
    },
    {
      name: 'Office-Lyon',
      class: 'Location',
      status: 'in_production',
      env_id: devEnvId,
      external_key: 'LOC-OFF-LYN',
      attributes: {
        address: '456 Avenue Principale, 69000 Lyon',
        city: 'Lyon',
        country: 'FR',
      },
    },

    // Personnes
    {
      name: 'Jean Dupont',
      class: 'Person',
      status: 'in_production',
      external_key: 'PERSON-JDUPONT',
      attributes: {
        email: 'jean.dupont@techcorp.com',
        phone: '+33 1 23 45 67 89',
      },
    },

    // Groupes
    {
      name: 'IT-Operations',
      class: 'Group',
      status: 'in_production',
      external_key: 'GROUP-ITOPS',
      attributes: {
        group_email: 'it-ops@techcorp.com',
      },
    },

    // Serveurs physiques
    {
      name: 'SRV-PROD-01',
      class: 'Server',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'srv-prod-01.techcorp.com',
      attributes: {
        fqdn: 'srv-prod-01.techcorp.com',
        ip_addresses: '10.0.1.10',
        os_name: 'VMware ESXi',
        os_version: '7.0.3',
        cpu_count: 16,
        memory_gb: 64,
        disk_size_gb: 1000,
        virtualization: 'VMware',
        datacenter: 'DC-Paris-01',
        manufacturer: 'Dell',
        model: 'PowerEdge R740',
        serial_number: 'SRV001PROD2023',
      },
    },
    {
      name: 'SRV-PROD-02',
      class: 'Server',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'srv-prod-02.techcorp.com',
      attributes: {
        fqdn: 'srv-prod-02.techcorp.com',
        ip_addresses: '10.0.1.11',
        os_name: 'VMware ESXi',
        os_version: '7.0.3',
        cpu_count: 16,
        memory_gb: 64,
        disk_size_gb: 1000,
        virtualization: 'VMware',
        datacenter: 'DC-Paris-01',
        manufacturer: 'Dell',
        model: 'PowerEdge R740',
        serial_number: 'SRV002PROD2023',
      },
    },

    // Machines virtuelles
    {
      name: 'VM-WEB-01',
      class: 'VirtualMachine',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'vm-web-01.techcorp.com',
      attributes: {
        hostname: 'vm-web-01',
        vm_id: 'vm-50314c2a-8b5e-4d89-9c3f-1234567890ab',
        ip_addresses: '10.0.2.10',
        os_name: 'Ubuntu Server',
        os_version: '22.04 LTS',
        cpu_count: 4,
        memory_gb: 8,
        disk_size_gb: 100,
        hypervisor: 'VMware ESXi',
        tools_status: 'running',
      },
    },
    {
      name: 'VM-WEB-02',
      class: 'VirtualMachine',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'vm-web-02.techcorp.com',
      attributes: {
        hostname: 'vm-web-02',
        vm_id: 'vm-50314c2a-8b5e-4d89-9c3f-1234567890ac',
        ip_addresses: '10.0.2.11',
        os_name: 'Ubuntu Server',
        os_version: '22.04 LTS',
        cpu_count: 4,
        memory_gb: 8,
        disk_size_gb: 100,
        hypervisor: 'VMware ESXi',
        tools_status: 'running',
      },
    },
    {
      name: 'VM-DB-01',
      class: 'VirtualMachine',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'vm-db-01.techcorp.com',
      attributes: {
        hostname: 'vm-db-01',
        vm_id: 'vm-50314c2a-8b5e-4d89-9c3f-1234567890ad',
        ip_addresses: '10.0.2.20',
        os_name: 'Ubuntu Server',
        os_version: '22.04 LTS',
        cpu_count: 8,
        memory_gb: 16,
        disk_size_gb: 500,
        hypervisor: 'VMware ESXi',
        tools_status: 'running',
      },
    },

    // Équipements réseau
    {
      name: 'SW-CORE-01',
      class: 'NetworkDevice',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'sw-core-01.techcorp.com',
      attributes: {
        device_type: 'switch',
        mgmt_ip: '10.0.0.10',
        port_count: 48,
        firmware: '15.2(4)S7',
        vlan_support: 'true',
      },
    },

    // Services applicatifs
    {
      name: 'E-Commerce-Frontend',
      class: 'ApplicationService',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'ecommerce-frontend',
      attributes: {
        service_url: 'https://shop.techcorp.com',
        service_port: 3000,
        protocol: 'HTTPS',
        app_version: '1.2.5',
        language: 'React/Node.js',
        config_files: '["nginx.conf", "app.json"]',
        dependencies: '["ecommerce-api", "cdn-service"]',
      },
    },
    {
      name: 'E-Commerce-API',
      class: 'ApplicationService',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'ecommerce-api',
      attributes: {
        service_url: 'https://api.techcorp.com',
        service_port: 8080,
        protocol: 'HTTPS',
        app_version: '2.1.3',
        language: 'Node.js',
        config_files: '["config.json", "database.json"]',
        dependencies: '["postgresql-main", "redis-cache"]',
      },
    },

    // Bases de données
    {
      name: 'PostgreSQL-Main',
      class: 'DatabaseInstance',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'postgres-main',
      attributes: {
        db_type: 'PostgreSQL',
        db_version: '15.2',
        db_port: 5432,
        db_size_gb: 50,
        instance_name: 'ecommerce_prod',
        cluster_mode: 'false',
        backup_policy: 'daily-full',
      },
    },
    {
      name: 'Redis-Cache',
      class: 'DatabaseInstance',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'redis-cache',
      attributes: {
        db_type: 'Redis',
        db_version: '7.0',
        db_port: 6379,
        db_size_gb: 2,
        instance_name: 'cache',
        cluster_mode: 'false',
        backup_policy: 'none',
      },
    },

    // Services métier
    {
      name: 'E-Commerce-Platform',
      class: 'BusinessService',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: 'business-ecommerce',
      attributes: {
        sla_target: 99.9,
        users_count: 5000,
        business_hours: '24/7',
      },
    },

    // Environnement de staging
    {
      name: 'VM-STAGING-01',
      class: 'VirtualMachine',
      status: 'in_test',
      env_id: stagingEnvId,
      external_key: 'vm-staging-01.techcorp.com',
      attributes: {
        hostname: 'vm-staging-01',
        vm_id: 'vm-50314c2a-8b5e-4d89-9c3f-1234567890ae',
        ip_addresses: '10.0.3.10',
        os_name: 'Ubuntu Server',
        os_version: '22.04 LTS',
        cpu_count: 2,
        memory_gb: 4,
        disk_size_gb: 50,
        hypervisor: 'VMware ESXi',
        tools_status: 'running',
      },
    },
    {
      name: 'E-Commerce-API-Staging',
      class: 'ApplicationService',
      status: 'in_test',
      env_id: stagingEnvId,
      external_key: 'ecommerce-api-staging',
      attributes: {
        service_url: 'https://staging-api.techcorp.com',
        service_port: 8080,
        protocol: 'HTTPS',
        app_version: '2.2.0-rc.1',
        language: 'Node.js',
        config_files: '["config.staging.json"]',
        dependencies: '["postgresql-staging"]',
      },
    },
  ];

  // D'abord récupérer tous les CI existants
  try {
    const existingCIs = await apiCall('get', '/ci?limit=100');
    existingCIs.data.forEach(ci => {
      createdEntities.cis[ci.name] = ci.ci_id;
    });
    console.log('CI existants récupérés:', Object.keys(createdEntities.cis).length, 'éléments');
  } catch (error) {
    console.log('Erreur récupération CI existants:', error.message);
  }

  for (const ci of cis) {
    const classId = createdEntities.classes[ci.class];
    if (!classId) {
      console.log(`⚠ Classe ${ci.class} non trouvée pour CI ${ci.name}`);
      continue;
    }

    if (createdEntities.cis[ci.name]) {
      console.log(`⚠ CI existant utilisé: ${ci.name} (ID: ${createdEntities.cis[ci.name]})`);
      continue;
    }

    const payload = {
      class_id: classId,
      name: ci.name,
      status: ci.status,
      external_key: ci.external_key,
      attributes: ci.attributes || {},
    };

    if (ci.env_id) {
      payload.env_id = ci.env_id;
    }

    try {
      const result = await apiCall('post', '/ci', payload);
      createdEntities.cis[ci.name] = result.data.ci_id;
      console.log(`✓ CI créé: ${ci.name} (ID: ${result.data.ci_id})`);
    } catch (error) {
      console.log(`⚠ Erreur création CI ${ci.name}:`, error.response?.data?.message || error.message);
      if (error.response?.data?.errors) {
        console.log(`   Détails:`, error.response.data.errors);
      }
    }
  }
}

/**
 * 6. Créer les relations entre CIs
 */
async function createRelations() {
  console.log('\n=== CRÉATION DES RELATIONS ===');

  const relations = [
    // Relations d'hébergement
    { type: 'HostedOn', src: 'SRV-PROD-01', dst: 'DC-Paris-01', status: 'in_production' },
    { type: 'HostedOn', src: 'SRV-PROD-02', dst: 'DC-Paris-01', status: 'in_production' },
    { type: 'HostedOn', src: 'SW-CORE-01', dst: 'DC-Paris-01', status: 'in_production' },

    // VMs s'exécutent sur serveurs physiques
    { type: 'RunsOn_VM', src: 'VM-WEB-01', dst: 'SRV-PROD-01', status: 'in_production' },
    { type: 'RunsOn_VM', src: 'VM-WEB-02', dst: 'SRV-PROD-01', status: 'in_production' },
    { type: 'RunsOn_VM', src: 'VM-DB-01', dst: 'SRV-PROD-02', status: 'in_production' },
    { type: 'RunsOn_VM', src: 'VM-STAGING-01', dst: 'SRV-PROD-02', status: 'in_production' },

    // Applications s'exécutent sur des VMs
    { type: 'RunsOn', src: 'E-Commerce-Frontend', dst: 'VM-WEB-01', status: 'in_production' },
    { type: 'RunsOn', src: 'E-Commerce-API', dst: 'VM-WEB-02', status: 'in_production' },
    { type: 'RunsOn', src: 'PostgreSQL-Main', dst: 'VM-DB-01', status: 'in_production' },
    { type: 'RunsOn', src: 'Redis-Cache', dst: 'VM-DB-01', status: 'in_production' },
    { type: 'RunsOn', src: 'E-Commerce-API-Staging', dst: 'VM-STAGING-01', status: 'in_test' },

    // Applications utilisent des bases de données
    { type: 'Uses', src: 'E-Commerce-API', dst: 'PostgreSQL-Main', status: 'in_production' },
    { type: 'Uses', src: 'E-Commerce-API', dst: 'Redis-Cache', status: 'in_production' },

    // Services métier fournis par services applicatifs
    { type: 'ProvidedBy', src: 'E-Commerce-Platform', dst: 'E-Commerce-Frontend', status: 'in_production' },
    { type: 'ProvidedBy', src: 'E-Commerce-Platform', dst: 'E-Commerce-API', status: 'in_production' },

    // Dépendances fonctionnelles
    { type: 'DependsOn', src: 'E-Commerce-Frontend', dst: 'E-Commerce-API', status: 'in_production' },
    { type: 'DependsOn', src: 'E-Commerce-API', dst: 'PostgreSQL-Main', status: 'in_production' },
    { type: 'DependsOn', src: 'E-Commerce-API', dst: 'Redis-Cache', status: 'in_production' },

    // Relations organisationnelles
    { type: 'OwnedBy', src: 'SRV-PROD-01', dst: 'TechCorp-SA', status: 'in_production' },
    { type: 'OwnedBy', src: 'SRV-PROD-02', dst: 'TechCorp-SA', status: 'in_production' },
    { type: 'OwnedBy', src: 'E-Commerce-Platform', dst: 'TechCorp-SA', status: 'in_production' },

    { type: 'MaintainedBy', src: 'SRV-PROD-01', dst: 'IT-Operations', status: 'in_production' },
    { type: 'MaintainedBy', src: 'SRV-PROD-02', dst: 'IT-Operations', status: 'in_production' },
    { type: 'MaintainedBy', src: 'SW-CORE-01', dst: 'IT-Operations', status: 'in_production' },

    // Connexions réseau
    { type: 'ConnectedTo', src: 'VM-WEB-01', dst: 'SW-CORE-01', status: 'in_production' },
    { type: 'ConnectedTo', src: 'VM-WEB-02', dst: 'SW-CORE-01', status: 'in_production' },
    { type: 'ConnectedTo', src: 'VM-DB-01', dst: 'SW-CORE-01', status: 'in_production' },
  ];

  for (const relation of relations) {
    const relTypeId = createdEntities.relationTypes[relation.type];
    const srcCiId = createdEntities.cis[relation.src];
    const dstCiId = createdEntities.cis[relation.dst];

    if (!relTypeId || srcCiId === undefined || dstCiId === undefined) {
      console.log(`⚠ Éléments manquants pour relation ${relation.src} -> ${relation.dst}`);
      console.log(`  Type: ${relTypeId}, Src: ${srcCiId}, Dst: ${dstCiId}`);
      continue;
    }

    const payload = {
      rel_type_id: relTypeId,
      src_ci_id: srcCiId,
      dst_ci_id: dstCiId,
      status: relation.status,
      discovered_by: 'sample-data-script',
      confidence: 1.0,
    };

    try {
      const result = await apiCall('post', '/relations', payload);
      console.log(`✓ Relation créée: ${relation.src} --[${relation.type}]--> ${relation.dst}`);
    } catch (error) {
      console.log(
        `⚠ Erreur création relation ${relation.src} -> ${relation.dst}:`,
        error.response?.data?.message || error.message,
      );
    }
  }
}

/**
 * Fonction principale
 */
async function main() {
  console.log("🚀 Début de la génération des données d'exemple pour le CMDB");
  console.log(`API Base URL: ${API_BASE_URL}`);
  console.log(`Skip JWT: ${SKIP_JWT}`);

  try {
    // Vérification de la connexion API
    await apiCall('get', '/health');
    console.log('✓ Connexion API établie');

    await createEnvironments();
    await createClasses();
    await createAttributeDefinitions();
    await createRelationTypes();
    // await createConfigurationItems();
    // await createRelations();

    console.log("\n🎉 Génération des données d'exemple terminée avec succès !");
    console.log('\n📊 Résumé des entités créées:');
    console.log(`- Classes: ${Object.keys(createdEntities.classes).length}`);
    console.log(`- Types de relations: ${Object.keys(createdEntities.relationTypes).length}`);
    console.log(`- Configuration Items: ${Object.keys(createdEntities.cis).length}`);

    console.log('\n🔍 Vous pouvez maintenant explorer les données via:');
    console.log(`- GET ${API_BASE_URL}/ci (tous les CIs)`);
    console.log(`- GET ${API_BASE_URL}/relations (toutes les relations)`);
    console.log(`- GET ${API_BASE_URL}/classes/hierarchy (hiérarchie des classes)`);
    console.log(`- GET ${API_BASE_URL}/ci/1/relations/transitive?depth=3 (relations transitives)`);
  } catch (error) {
    console.error('\n❌ Erreur lors de la génération des données:', error.message);
    process.exit(1);
  }
}

// Vérifier si le script est exécuté directement
if (require.main === module) {
  main();
}

module.exports = { main, createdEntities };
