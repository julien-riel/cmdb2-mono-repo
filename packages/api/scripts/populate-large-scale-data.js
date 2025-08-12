#!/usr/bin/env node

/**
 * Script de génération de données à grande échelle pour test de performance du CMDB
 *
 * Ce script simule le système informatique d'une PME "TechCorp Solutions" de 500 employés
 * avec une infrastructure distribuée sur 6 sites et environ 10 000 Configuration Items.
 *
 * Architecture simulée:
 * - 6 sites géographiques (siège + 5 succursales)
 * - ~150 serveurs physiques (ESXi/Hyper-V/bare-metal)
 * - ~800 machines virtuelles
 * - ~5000 services applicatifs
 * - ~2000 instances de bases de données
 * - ~500 équipements réseau
 * - ~600 personnes et groupes
 * - ~900 services métier et contrats
 * - Plus de 15 000 relations inter-CI
 */

const axios = require('axios');

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000/api';
const SKIP_JWT = process.env.SKIP_JWT === 'true';
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE) || 10; // Réduit pour éviter les timeouts BD
const BATCH_DELAY = parseInt(process.env.BATCH_DELAY) || 1000; // Délai entre lots en ms

// Configuration de l'authentification
const headers = {};
if (!SKIP_JWT && process.env.JWT_TOKEN) {
  headers.Authorization = `Bearer ${process.env.JWT_TOKEN}`;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers,
  timeout: 120000, // Timeout encore plus élevé pour les opérations lourdes
});

// Stockage des entités créées avec compteurs
const entities = {
  environments: {},
  classes: {},
  relationTypes: {},
  cis: {},
  cisByClass: {},
  relations: [],
  existingNames: new Set(), // Pour éviter les doublons de noms
  stats: {
    cisCreated: 0,
    relationsCreated: 0,
    cisSkipped: 0,
    errors: 0,
    startTime: null,
    endTime: null,
    // Compteurs par type de CI
    ciTypeStats: {
      Location: { created: 0, skipped: 0 },
      Server: { created: 0, skipped: 0 },
      VirtualMachine: { created: 0, skipped: 0 },
      ApplicationService: { created: 0, skipped: 0 },
      DatabaseInstance: { created: 0, skipped: 0 },
      NetworkDevice: { created: 0, skipped: 0 },
      Person: { created: 0, skipped: 0 },
      Group: { created: 0, skipped: 0 },
      BusinessService: { created: 0, skipped: 0 },
    },
  },
};

// Configuration des probabilités pour la génération réaliste
const CONFIG =
  process.env.CONFIG_SCALE === 'small'
    ? {
        // Configuration pour ~500 CIs (mêmes proportions, échelle réduite)
        sites: 3,
        serversPerSite: 3, // 9 total (1.8%)
        vmsPerServer: 4.4, // ~40 total (8.0%)
        servicesPerVm: 6.25, // ~250 total (50.0%)
        dbInstancesPerSite: 33, // ~100 total (20.0%)
        networkDevicesPerSite: 8, // ~25 total (5.0%)
        peoplePerSite: 10, // ~30 total (6.0%)
        groupsPerSite: 2, // ~6 total (1.2%)
        businessServicesPerSite: 15, // ~45 total (9.0%)
      }
    : {
        // Configuration standard pour ~10,000 CIs
        sites: 6,
        serversPerSite: 25, // 150 total
        vmsPerServer: 5.3, // ~800 total
        servicesPerVm: 6.25, // ~5000 total
        dbInstancesPerSite: 333, // ~2000 total
        networkDevicesPerSite: 83, // ~500 total
        peoplePerSite: 100, // ~600 total
        groupsPerSite: 20, // ~120 total
        businessServicesPerSite: 150, // ~900 total
      };

/**
 * Génère un nom unique en ajoutant un suffixe unique
 */
function generateUniqueName(baseName, useTimestamp = true) {
  let candidateName = baseName;

  // Si on veut utiliser un timestamp, générer un suffixe unique à chaque appel
  if (useTimestamp) {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;
    candidateName = `${baseName}-${uniqueSuffix}`;
  }

  let counter = 1;
  while (entities.existingNames.has(candidateName)) {
    if (useTimestamp) {
      const uniqueSuffix = `${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}-${counter}`;
      candidateName = `${baseName}-${uniqueSuffix}`;
    } else {
      candidateName = `${baseName}-${counter}`;
    }
    counter++;
  }

  entities.existingNames.add(candidateName);
  return candidateName;
}

/**
 * Fonction utilitaire pour les appels API avec gestion d'erreur et retry
 */
async function apiCall(method, endpoint, data = null, retryCount = 3) {
  for (let attempt = 1; attempt <= retryCount; attempt++) {
    try {
      const response = await api[method](endpoint, data);
      return response.data;
    } catch (error) {
      entities.stats.errors++;

      if (attempt === retryCount) {
        console.error(`❌ Échec définitif ${method.toUpperCase()} ${endpoint} (${retryCount} tentatives)`);
        if (error.response) {
          console.error(`Status: ${error.response.status}`);
          console.error(`Data:`, error.response.data?.message || error.response.data);
        } else {
          console.error(error.message);
        }
        throw error;
      }

      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      console.warn(`⚠ Tentative ${attempt}/${retryCount} échouée pour ${method.toUpperCase()} ${endpoint}, retry...`);
    }
  }
}

/**
 * Traitement par lots pour optimiser les performances
 */
async function processBatch(items, processFn, batchSize = BATCH_SIZE, itemType = 'éléments') {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);

    // Déterminer le type d'objet dominant dans ce lot
    const types = batch.map(item => item.class || itemType).filter(Boolean);
    const typeCount = {};
    types.forEach(type => (typeCount[type] = (typeCount[type] || 0) + 1));
    const dominantType = Object.keys(typeCount).reduce((a, b) => (typeCount[a] > typeCount[b] ? a : b), itemType);

    console.log(
      `📦 Lot ${Math.floor(i / batchSize) + 1}/${Math.ceil(items.length / batchSize)}: ${batch.length} ${dominantType}${types.length > 1 ? ` (+${Object.keys(typeCount).length - 1} autres types)` : ''}`,
    );

    // Traitement SÉQUENTIEL au lieu de parallèle pour éviter la surcharge BD
    const batchResults = [];
    let created = 0,
      skipped = 0,
      errors = 0;
    const initialSkipped = entities.stats.cisSkipped; // Capturer l'état initial

    for (const item of batch) {
      try {
        const result = await processFn(item);
        if (result !== null) {
          batchResults.push(result);
          created++;
        } else {
          errors++;
        }
        // Petite pause entre chaque élément
        await new Promise(resolve => setTimeout(resolve, 50));
      } catch (error) {
        console.warn(`⚠ Erreur pour élément: ${error.message}`);
        errors++;
      }
    }

    // Calculer les CIs ignorés dans ce lot spécifiquement
    const batchSkipped = entities.stats.cisSkipped - initialSkipped;

    // Afficher le résumé du lot
    if (created > 0 || batchSkipped > 0 || errors > 0) {
      console.log(`   ✅ ${created} créés | ⏭️ ${batchSkipped} ignorés | ❌ ${errors} erreurs`);
    }

    results.push(...batchResults);

    // Pause plus longue entre les lots pour laisser respirer la BD
    if (i + batchSize < items.length) {
      console.log(`⏳ Pause de ${BATCH_DELAY}ms avant le prochain lot...`);
      await new Promise(resolve => setTimeout(resolve, BATCH_DELAY));
    }
  }
  return results;
}

/**
 * Récupération des environnements existants
 */
async function loadEnvironments() {
  console.log('\n=== CHARGEMENT DES ENVIRONNEMENTS ===');
  try {
    const result = await apiCall('get', '/environments');
    result.data.forEach(env => {
      entities.environments[env.name.toLowerCase()] = env.env_id;
    });
    console.log('✓ Environnements chargés:', Object.keys(entities.environments).length);
  } catch (error) {
    console.log("⚠ Pas d'environnements trouvés");
  }
}

/**
 * Création ou récupération des classes CI
 */
async function setupClasses() {
  console.log('\n=== SETUP DES CLASSES ===');

  try {
    const existingClasses = await apiCall('get', '/classes');
    existingClasses.data.forEach(cls => {
      entities.classes[cls.name] = cls.class_id;
      entities.cisByClass[cls.name] = [];
    });
    console.log('✓ Classes existantes chargées:', Object.keys(entities.classes).length);
  } catch (error) {
    console.warn('⚠ Erreur chargement classes:', error.message);
  }
}

/**
 * Création ou récupération des types de relations
 */
async function setupRelationTypes() {
  console.log('\n=== SETUP DES TYPES DE RELATIONS ===');

  try {
    const existingTypes = await apiCall('get', '/relation-types');
    existingTypes.data.forEach(type => {
      entities.relationTypes[type.name] = type.rel_type_id;
    });
    console.log('✓ Types de relations chargés:', Object.keys(entities.relationTypes).length);
  } catch (error) {
    console.warn('⚠ Erreur chargement types relations:', error.message);
  }
}

/**
 * Chargement des CIs existants pour éviter les doublons
 */
async function loadExistingCIs() {
  console.log('\n=== CHARGEMENT DES CIs EXISTANTS ===');

  try {
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      const response = await apiCall('get', `/ci?limit=${limit}&offset=${offset}`);

      response.data.forEach(ci => {
        entities.cis[ci.name] = ci.ci_id;
        entities.existingNames.add(ci.name);

        // Grouper par classe si on connaît la classe
        if (ci.class_name) {
          if (!entities.cisByClass[ci.class_name]) {
            entities.cisByClass[ci.class_name] = [];
          }
          entities.cisByClass[ci.class_name].push(ci.ci_id);
        }
      });

      offset += limit;
      hasMore = response.data.length === limit && offset < response.pagination.total;

      if (hasMore) {
        console.log(`📦 Chargés: ${offset}/${response.pagination.total} CIs existants...`);
      }
    }

    console.log(`✅ Total CIs existants chargés: ${Object.keys(entities.cis).length}`);
  } catch (error) {
    console.warn('⚠ Erreur chargement CIs existants:', error.message);
  }
}

/**
 * Générateurs de noms réalistes
 */
const generators = {
  siteName: index => {
    const cities = [
      'Paris',
      'Lyon',
      'Marseille',
      'Toulouse',
      'Nantes',
      'Strasbourg',
      'Montpellier',
      'Bordeaux',
      'Lille',
      'Rennes',
    ];
    return index === 0 ? 'Siège-Paris' : `Succursale-${cities[index % cities.length]}`;
  },

  serverName: (siteIndex, serverIndex) => {
    const prefix = siteIndex === 0 ? 'HQ' : `S${siteIndex}`;
    const types = ['ESX', 'HYP', 'LNX', 'WIN'];
    return `SRV-${prefix}-${types[serverIndex % types.length]}-${String(serverIndex + 1).padStart(2, '0')}`;
  },

  vmName: (serverName, vmIndex) => {
    const purposes = ['WEB', 'APP', 'DB', 'CACHE', 'QUEUE', 'MON', 'LOG', 'FILE', 'MAIL', 'DNS'];
    return `VM-${serverName.split('-')[1]}-${purposes[vmIndex % purposes.length]}-${String(vmIndex + 1).padStart(2, '0')}`;
  },

  serviceName: (vmName, serviceIndex) => {
    const services = ['nginx', 'apache', 'tomcat', 'nodejs', 'dotnet', 'python', 'java', 'php', 'golang', 'ruby'];
    const types = ['api', 'web', 'worker', 'scheduler', 'gateway', 'auth', 'search', 'cdn', 'proxy', 'lb'];
    return `${services[serviceIndex % services.length]}-${types[serviceIndex % types.length]}-${vmName.split('-').slice(-2).join('-')}`;
  },

  dbName: (site, dbIndex) => {
    const types = ['postgres', 'mysql', 'mongodb', 'redis', 'elastic', 'influx', 'cassandra', 'oracle'];
    const purposes = ['main', 'cache', 'logs', 'metrics', 'backup', 'staging', 'analytics', 'archive'];
    return `${types[dbIndex % types.length]}-${purposes[dbIndex % purposes.length]}-${site}`;
  },

  networkDeviceName: (siteIndex, devIndex) => {
    const types = ['SW', 'RTR', 'FW', 'LB', 'WAF', 'VPN'];
    const prefix = siteIndex === 0 ? 'HQ' : `S${siteIndex}`;
    return `${types[devIndex % types.length]}-${prefix}-${String(devIndex + 1).padStart(2, '0')}`;
  },

  personName: () => {
    const firstNames = [
      'Jean',
      'Marie',
      'Pierre',
      'Sophie',
      'Michel',
      'Catherine',
      'Philippe',
      'Isabelle',
      'Alain',
      'Nathalie',
    ];
    const lastNames = [
      'Martin',
      'Bernard',
      'Dubois',
      'Thomas',
      'Robert',
      'Richard',
      'Petit',
      'Durand',
      'Leroy',
      'Moreau',
    ];
    return `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
  },

  email: name => {
    return name.toLowerCase().replace(' ', '.') + '@techcorp-solutions.com';
  },
};

/**
 * Générateurs d'attributs réalistes
 */
const attributeGenerators = {
  server: (name, siteIndex) => ({
    fqdn: `${name.toLowerCase()}.site${siteIndex}.techcorp.local`,
    ip_addresses: `10.${siteIndex}.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`,
    os_name: ['VMware ESXi', 'Microsoft Hyper-V', 'Ubuntu Server', 'Windows Server'][Math.floor(Math.random() * 4)],
    os_version: Math.random() > 0.7 ? '2022' : '2019',
    cpu_count: [8, 16, 24, 32][Math.floor(Math.random() * 4)],
    memory_gb: [32, 64, 128, 256][Math.floor(Math.random() * 4)],
    disk_size_gb: [500, 1000, 2000, 4000][Math.floor(Math.random() * 4)],
    manufacturer: ['Dell', 'HPE', 'Lenovo', 'Cisco'][Math.floor(Math.random() * 4)],
    model: `Model-${Math.floor(Math.random() * 1000)}`,
    serial_number: `SN${Date.now()}${Math.floor(Math.random() * 1000)}`,
  }),

  vm: (name, serverName) => ({
    hostname: name.toLowerCase(),
    vm_id: `vm-${Math.random().toString(36).substr(2, 9)}`,
    ip_addresses: `10.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`,
    os_name: ['Ubuntu Server', 'Windows Server', 'CentOS', 'Debian'][Math.floor(Math.random() * 4)],
    os_version: Math.random() > 0.5 ? '22.04' : '20.04',
    cpu_count: [1, 2, 4, 8][Math.floor(Math.random() * 4)],
    memory_gb: [2, 4, 8, 16][Math.floor(Math.random() * 4)],
    disk_size_gb: [20, 50, 100, 200][Math.floor(Math.random() * 4)],
    hypervisor: serverName.includes('ESX') ? 'VMware ESXi' : 'Microsoft Hyper-V',
    tools_status: Math.random() > 0.1 ? 'running' : 'outdated',
  }),

  service: name => ({
    service_url: Math.random() > 0.3 ? `https://${name.replace(/[^a-z0-9]/gi, '')}.techcorp-solutions.com` : null,
    service_port: [80, 443, 8080, 8443, 3000, 5000, 9000][Math.floor(Math.random() * 7)],
    protocol: Math.random() > 0.3 ? 'HTTPS' : 'HTTP',
    app_version: `${Math.floor(Math.random() * 5) + 1}.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 10)}`,
    language: ['Node.js', 'Java', 'Python', 'C#', '.NET', 'PHP', 'Go', 'Ruby'][Math.floor(Math.random() * 8)],
  }),

  database: name => ({
    db_type: name.split('-')[0],
    db_version: Math.random() > 0.5 ? '15.2' : '14.8',
    db_port: name.includes('postgres') ? 5432 : name.includes('mysql') ? 3306 : name.includes('redis') ? 6379 : 27017,
    db_size_gb: Math.floor(Math.random() * 500) + 10,
    instance_name: name.split('-').slice(1).join('_'),
    cluster_mode: Math.random() > 0.8 ? 'true' : 'false',
    backup_policy: ['daily-full', 'daily-incremental', 'weekly', 'none'][Math.floor(Math.random() * 4)],
  }),

  networkDevice: name => ({
    device_type: name.split('-')[0].toLowerCase(),
    mgmt_ip: `10.0.0.${Math.floor(Math.random() * 254) + 1}`,
    port_count: [24, 48][Math.floor(Math.random() * 2)],
    firmware: `v${Math.floor(Math.random() * 10) + 10}.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 10)}`,
    vlan_support: Math.random() > 0.2 ? 'true' : 'false',
  }),

  person: name => ({
    email: generators.email(name),
    phone: `+33 ${Math.floor(Math.random() * 9) + 1} ${Array(8)
      .fill()
      .map(() => Math.floor(Math.random() * 10))
      .join('')}`,
  }),
};

/**
 * Création des Configuration Items par lot
 */
async function createCIBatch(ciData) {
  const classId = entities.classes[ciData.class];
  if (!classId) {
    console.warn(`⚠ Classe ${ciData.class} non trouvée pour ${ciData.name}`);
    return null;
  }

  // Vérifier si le CI existe déjà
  if (entities.cis[ciData.name]) {
    entities.stats.cisSkipped++;
    if (entities.stats.ciTypeStats[ciData.class]) {
      entities.stats.ciTypeStats[ciData.class].skipped++;
    }
    return { name: ciData.name, id: entities.cis[ciData.name], class: ciData.class };
  }

  const payload = {
    class_id: classId,
    name: ciData.name,
    status: ciData.status || 'in_production',
    external_key: ciData.external_key,
    attributes: ciData.attributes || {},
  };

  if (ciData.env_id) {
    payload.env_id = ciData.env_id;
  }

  try {
    const result = await apiCall('post', '/ci', payload);
    const ciId = result.data.ci_id;
    entities.cis[ciData.name] = ciId;

    if (!entities.cisByClass[ciData.class]) {
      entities.cisByClass[ciData.class] = [];
    }
    entities.cisByClass[ciData.class].push(ciId);
    entities.stats.cisCreated++;

    // Mise à jour des compteurs par type
    if (entities.stats.ciTypeStats[ciData.class]) {
      entities.stats.ciTypeStats[ciData.class].created++;
    }

    return { name: ciData.name, id: ciId, class: ciData.class };
  } catch (error) {
    if (error.response?.status === 409) {
      // Conflit de nom - le CI existe déjà
      entities.stats.cisSkipped++;
      if (entities.stats.ciTypeStats[ciData.class]) {
        entities.stats.ciTypeStats[ciData.class].skipped++;
      }
    }
    return null;
  }
}

/**
 * Génération et création de tous les CIs
 */
async function generateAndCreateAllCIs() {
  console.log('\n=== GÉNÉRATION ET CRÉATION DES CONFIGURATION ITEMS ===');

  const prodEnvId = entities.environments['production'] || 4;
  const stagingEnvId = entities.environments['staging'] || 3;
  const devEnvId = entities.environments['development'] || 1;

  let allCIs = [];

  // 1. Sites (6)
  console.log('\n🏢 Génération des sites...');
  for (let i = 0; i < CONFIG.sites; i++) {
    const baseName = generators.siteName(i);
    const uniqueName = generateUniqueName(baseName);
    allCIs.push({
      name: uniqueName,
      class: 'Location',
      status: 'in_production',
      env_id: prodEnvId,
      external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
      attributes: {
        address: `${Math.floor(Math.random() * 999) + 1} Rue de la ${i === 0 ? 'République' : 'Liberté'}, ${75000 + i} ${baseName.split('-')[1]}`,
        city: baseName.split('-')[1],
        country: 'FR',
      },
    });
  }

  // 2. Serveurs physiques (~150)
  console.log('🖥️ Génération des serveurs physiques...');
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    for (let serverIndex = 0; serverIndex < CONFIG.serversPerSite; serverIndex++) {
      const baseName = generators.serverName(siteIndex, serverIndex);
      const uniqueName = generateUniqueName(baseName);
      allCIs.push({
        name: uniqueName,
        class: 'Server',
        status: 'in_production',
        env_id: prodEnvId,
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: attributeGenerators.server(baseName, siteIndex),
      });
    }
  }

  // 3. Machines virtuelles (~800)
  console.log('💻 Génération des machines virtuelles...');
  let vmCount = 0;
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    for (let serverIndex = 0; serverIndex < CONFIG.serversPerSite; serverIndex++) {
      const serverName = generators.serverName(siteIndex, serverIndex);
      const vmsForThisServer = Math.floor(CONFIG.vmsPerServer + (Math.random() - 0.5) * 2);

      for (let vmIndex = 0; vmIndex < vmsForThisServer && vmCount < 800; vmIndex++) {
        const baseName = generators.vmName(serverName, vmIndex);
        const uniqueName = generateUniqueName(baseName);
        const envId = Math.random() < 0.8 ? prodEnvId : Math.random() < 0.6 ? stagingEnvId : devEnvId;
        allCIs.push({
          name: uniqueName,
          class: 'VirtualMachine',
          status: envId === prodEnvId ? 'in_production' : 'in_test',
          env_id: envId,
          external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
          attributes: attributeGenerators.vm(baseName, serverName),
        });
        vmCount++;
      }
    }
  }

  // 4. Services applicatifs (~5000)
  console.log('🚀 Génération des services applicatifs...');
  let serviceCount = 0;
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    for (let serverIndex = 0; serverIndex < CONFIG.serversPerSite; serverIndex++) {
      const serverName = generators.serverName(siteIndex, serverIndex);
      const vmsForThisServer = Math.floor(CONFIG.vmsPerServer + (Math.random() - 0.5) * 2);

      for (let vmIndex = 0; vmIndex < vmsForThisServer && serviceCount < 5000; vmIndex++) {
        const baseVmName = generators.vmName(serverName, vmIndex);
        const servicesForThisVm = Math.floor(CONFIG.servicesPerVm + (Math.random() - 0.5) * 3);

        for (let serviceIndex = 0; serviceIndex < servicesForThisVm && serviceCount < 5000; serviceIndex++) {
          const baseName = generators.serviceName(baseVmName, serviceIndex);
          const uniqueName = generateUniqueName(baseName);
          const envId = baseVmName.includes('PROD')
            ? prodEnvId
            : baseVmName.includes('STAGE')
              ? stagingEnvId
              : devEnvId;
          allCIs.push({
            name: uniqueName,
            class: 'ApplicationService',
            status: envId === prodEnvId ? 'in_production' : 'in_test',
            env_id: envId,
            external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
            attributes: attributeGenerators.service(baseName),
          });
          serviceCount++;
        }
      }
    }
  }

  // 5. Bases de données (~2000)
  console.log('🗄️ Génération des bases de données...');
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    const siteName = generators.siteName(siteIndex);
    for (let dbIndex = 0; dbIndex < CONFIG.dbInstancesPerSite; dbIndex++) {
      const baseName = generators.dbName(siteName.split('-')[1], dbIndex);
      const uniqueName = generateUniqueName(baseName);
      const envId = Math.random() < 0.7 ? prodEnvId : Math.random() < 0.5 ? stagingEnvId : devEnvId;
      allCIs.push({
        name: uniqueName,
        class: 'DatabaseInstance',
        status: envId === prodEnvId ? 'in_production' : 'in_test',
        env_id: envId,
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: attributeGenerators.database(baseName),
      });
    }
  }

  // 6. Équipements réseau (~500)
  console.log('🌐 Génération des équipements réseau...');
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    for (let devIndex = 0; devIndex < CONFIG.networkDevicesPerSite; devIndex++) {
      const baseName = generators.networkDeviceName(siteIndex, devIndex);
      const uniqueName = generateUniqueName(baseName);
      allCIs.push({
        name: uniqueName,
        class: 'NetworkDevice',
        status: 'in_production',
        env_id: prodEnvId,
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: attributeGenerators.networkDevice(baseName),
      });
    }
  }

  // 7. Personnes (~600)
  console.log('👥 Génération des personnes...');
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    for (let personIndex = 0; personIndex < CONFIG.peoplePerSite; personIndex++) {
      const baseName = generators.personName();
      const uniqueName = generateUniqueName(baseName);
      allCIs.push({
        name: uniqueName,
        class: 'Person',
        status: 'in_production',
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: attributeGenerators.person(baseName),
      });
    }
  }

  // 8. Groupes (~120)
  console.log('🏢 Génération des groupes...');
  const groupTypes = ['IT-Operations', 'Development', 'QA', 'Security', 'Support', 'Business', 'Finance', 'HR'];
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    const siteName = generators.siteName(siteIndex);
    for (let groupIndex = 0; groupIndex < CONFIG.groupsPerSite; groupIndex++) {
      const groupType = groupTypes[groupIndex % groupTypes.length];
      const baseName = `${groupType}-${siteName.split('-')[1]}`;
      const uniqueName = generateUniqueName(baseName);
      allCIs.push({
        name: uniqueName,
        class: 'Group',
        status: 'in_production',
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: {
          group_email: `${baseName.toLowerCase().replace(' ', '-')}@techcorp-solutions.com`,
        },
      });
    }
  }

  // 9. Services métier (~900)
  console.log('💼 Génération des services métier...');
  const businessServices = [
    'E-Commerce',
    'CRM',
    'ERP',
    'Analytics',
    'Security',
    'Backup',
    'Monitoring',
    'Documentation',
  ];
  for (let siteIndex = 0; siteIndex < CONFIG.sites; siteIndex++) {
    const siteName = generators.siteName(siteIndex);
    for (let serviceIndex = 0; serviceIndex < CONFIG.businessServicesPerSite; serviceIndex++) {
      const serviceType = businessServices[serviceIndex % businessServices.length];
      const baseName = `${serviceType}-Platform-${siteName.split('-')[1]}`;
      const uniqueName = generateUniqueName(baseName);
      const envId = Math.random() < 0.8 ? prodEnvId : stagingEnvId;
      allCIs.push({
        name: uniqueName,
        class: 'BusinessService',
        status: envId === prodEnvId ? 'in_production' : 'in_test',
        env_id: envId,
        external_key: uniqueName.toLowerCase().replace(/\s+/g, '-'),
        attributes: {
          sla_target: Math.random() < 0.3 ? 99.9 : Math.random() < 0.6 ? 99.5 : 95.0,
          users_count: Math.floor(Math.random() * 1000) + 10,
          business_hours: Math.random() < 0.3 ? '24/7' : '8h-18h Mon-Fri',
        },
      });
    }
  }

  console.log(`\n📊 Total CIs à créer: ${allCIs.length}`);

  // Création par lots
  console.log('\n🔄 Création des CIs par lots...');
  const results = await processBatch(allCIs, createCIBatch, BATCH_SIZE, 'CIs');
  console.log(`✅ CIs créés: ${results.length}/${allCIs.length}`);

  return results;
}

/**
 * Création des relations de manière intelligente
 */
async function createRelationBatch(relationData) {
  const relTypeId = entities.relationTypes[relationData.type];
  const srcCiId = entities.cis[relationData.src];
  const dstCiId = entities.cis[relationData.dst];

  if (!relTypeId || !srcCiId || !dstCiId) {
    return null;
  }

  const payload = {
    rel_type_id: relTypeId,
    src_ci_id: srcCiId,
    dst_ci_id: dstCiId,
    status: relationData.status || 'in_production',
    discovered_by: 'large-scale-generator',
    confidence: relationData.confidence || 0.95,
  };

  try {
    const result = await apiCall('post', '/relations', payload);
    entities.stats.relationsCreated++;
    return {
      src: relationData.src,
      dst: relationData.dst,
      type: relationData.type,
      id: result.data.rel_id,
    };
  } catch (error) {
    return null;
  }
}

/**
 * Génération intelligente des relations basée sur l'architecture
 */
async function generateAndCreateRelations() {
  console.log('\n=== GÉNÉRATION ET CRÉATION DES RELATIONS ===');

  let allRelations = [];

  // Récupérer les listes de CIs par classe
  const sites = Object.keys(entities.cis).filter(
    name => (entities.cis[name] && name.includes('Siège-')) || name.includes('Succursale-'),
  );
  const servers = Object.keys(entities.cis).filter(name => entities.cis[name] && name.startsWith('SRV-'));
  const vms = Object.keys(entities.cis).filter(name => entities.cis[name] && name.startsWith('VM-'));
  const services = Object.keys(entities.cis).filter(
    name => entities.cis[name] && !name.startsWith('SRV-') && !name.startsWith('VM-') && !name.includes('-'),
  );
  const databases = Object.keys(entities.cis).filter(
    name =>
      entities.cis[name] &&
      (name.includes('postgres') || name.includes('mysql') || name.includes('redis') || name.includes('mongodb')),
  );
  const networkDevices = Object.keys(entities.cis).filter(
    name => entities.cis[name] && (name.startsWith('SW-') || name.startsWith('RTR-') || name.startsWith('FW-')),
  );
  const people = Object.keys(entities.cis).filter(
    name => entities.cis[name] && name.split(' ').length === 2 && name.charAt(0).toUpperCase() === name.charAt(0),
  );
  const groups = Object.keys(entities.cis).filter(
    name =>
      entities.cis[name] &&
      name.includes('-') &&
      (name.includes('Operations') || name.includes('Development') || name.includes('QA')),
  );
  const businessServices = Object.keys(entities.cis).filter(name => entities.cis[name] && name.includes('-Platform-'));

  console.log(
    `📊 Relations à générer depuis: ${sites.length} sites, ${servers.length} serveurs, ${vms.length} VMs, ${services.length} services, ${databases.length} DBs, ${networkDevices.length} équipements réseau, ${people.length} personnes, ${groups.length} groupes, ${businessServices.length} services métier`,
  );

  // 1. Relations d'hébergement (servers -> sites)
  console.log("🏢 Génération relations d'hébergement...");
  servers.forEach(server => {
    const serverSite = server.includes('HQ') ? sites[0] : sites[Math.floor(Math.random() * (sites.length - 1)) + 1];
    if (serverSite) {
      allRelations.push({
        type: 'HostedOn',
        src: server,
        dst: serverSite,
        status: 'in_production',
      });
    }
  });

  // 2. Relations VM -> Server (VMs hébergées sur serveurs)
  console.log('💻 Génération relations VM -> Server...');
  vms.forEach(vm => {
    const vmSitePrefix = vm.split('-')[1]; // HQ, S1, S2, etc.
    const compatibleServers = servers.filter(server => server.includes(vmSitePrefix));
    if (compatibleServers.length > 0) {
      const targetServer = compatibleServers[Math.floor(Math.random() * compatibleServers.length)];
      allRelations.push({
        type: 'RunsOn_VM',
        src: vm,
        dst: targetServer,
        status: 'in_production',
      });
    }
  });

  // 3. Relations Service -> VM (services tournent sur VMs)
  console.log('🚀 Génération relations Service -> VM...');
  services.forEach(service => {
    // Associer service à VM compatible
    const serviceVMs = vms.filter(
      vm => Math.random() < 0.6, // 60% de chance qu'un service soit associé à une VM donnée
    );
    if (serviceVMs.length > 0) {
      const targetVM = serviceVMs[Math.floor(Math.random() * serviceVMs.length)];
      allRelations.push({
        type: 'RunsOn',
        src: service,
        dst: targetVM,
        status: 'in_production',
      });
    }
  });

  // 4. Relations Service -> Database (services utilisent des DBs)
  console.log('🗄️ Génération relations Service -> Database...');
  services.forEach(service => {
    const numDbs = Math.random() < 0.7 ? 1 : Math.random() < 0.9 ? 2 : 3; // La plupart des services utilisent 1-2 DBs
    for (let i = 0; i < numDbs; i++) {
      if (databases.length > 0 && Math.random() < 0.4) {
        // 40% chance pour chaque DB
        const targetDB = databases[Math.floor(Math.random() * databases.length)];
        allRelations.push({
          type: 'Uses',
          src: service,
          dst: targetDB,
          status: 'in_production',
        });
      }
    }
  });

  // 5. Relations Database -> VM (DBs tournent sur VMs)
  console.log('🏗️ Génération relations Database -> VM...');
  databases.forEach(database => {
    if (vms.length > 0) {
      const targetVM = vms[Math.floor(Math.random() * vms.length)];
      allRelations.push({
        type: 'RunsOn',
        src: database,
        dst: targetVM,
        status: 'in_production',
      });
    }
  });

  // 6. Relations réseau (équipements connectés)
  console.log('🌐 Génération relations réseau...');
  networkDevices.forEach(device => {
    const deviceSite = device.includes('HQ') ? sites[0] : sites[Math.floor(Math.random() * (sites.length - 1)) + 1];
    if (deviceSite) {
      allRelations.push({
        type: 'HostedOn',
        src: device,
        dst: deviceSite,
        status: 'in_production',
      });
    }
  });

  // 7. Relations organisationnelles
  console.log('👥 Génération relations organisationnelles...');

  // Services métier -> Services applicatifs
  businessServices.forEach(businessService => {
    const relatedAppServices = services.filter(
      service => Math.random() < 0.1, // 10% chance qu'un service app soit lié à un service métier
    );
    relatedAppServices.forEach(appService => {
      allRelations.push({
        type: 'ProvidedBy',
        src: businessService,
        dst: appService,
        status: 'in_production',
      });
    });
  });

  // Relations de maintenance (groupes maintiennent infrastructure)
  const itGroups = groups.filter(g => g.includes('IT-Operations') || g.includes('Development'));
  [...servers, ...networkDevices].forEach(infraItem => {
    if (itGroups.length > 0 && Math.random() < 0.3) {
      // 30% d'infrastructure maintenue par un groupe
      const maintainerGroup = itGroups[Math.floor(Math.random() * itGroups.length)];
      allRelations.push({
        type: 'MaintainedBy',
        src: infraItem,
        dst: maintainerGroup,
        status: 'in_production',
      });
    }
  });

  console.log(`\n📊 Total relations à créer: ${allRelations.length}`);

  // Création par lots
  console.log('\n🔄 Création des relations par lots...');
  const results = await processBatch(allRelations, createRelationBatch, BATCH_SIZE, 'relations');
  console.log(`✅ Relations créées: ${results.length}/${allRelations.length}`);

  return results;
}

/**
 * Affichage des statistiques intermédiaires
 */
function displayIntermediateStats() {
  const currentTime = Date.now();
  const duration = (currentTime - entities.stats.startTime) / 1000;
  const totalCIs = entities.stats.cisCreated + entities.stats.cisSkipped;

  console.log('\n📊 STATISTIQUES INTERMÉDIAIRES');
  console.log(`⏱️ Temps écoulé: ${duration.toFixed(1)}s`);
  console.log(
    `📈 Progression: ${totalCIs} CIs traités (${entities.stats.cisCreated} créés, ${entities.stats.cisSkipped} ignorés)`,
  );
  console.log(`🔗 Relations créées: ${entities.stats.relationsCreated}`);

  // Afficher les types de CI avec leurs compteurs
  const activeTypes = Object.entries(entities.stats.ciTypeStats)
    .filter(([, stats]) => stats.created > 0 || stats.skipped > 0)
    .sort(([, a], [, b]) => b.created + b.skipped - (a.created + a.skipped));

  if (activeTypes.length > 0) {
    console.log('📋 Par type de CI:');
    activeTypes.forEach(([type, stats]) => {
      const total = stats.created + stats.skipped;
      console.log(`  - ${type}: ${total} (✅ ${stats.created} | ⏭️ ${stats.skipped})`);
    });
  }
}

/**
 * Affichage des statistiques finales
 */
function displayStatistics() {
  const duration = (entities.stats.endTime - entities.stats.startTime) / 1000;
  const cisPerSecond = (entities.stats.cisCreated / duration).toFixed(2);
  const relationsPerSecond = (entities.stats.relationsCreated / duration).toFixed(2);

  console.log('\n' + '='.repeat(60));
  console.log('📊 STATISTIQUES FINALES DE GÉNÉRATION');
  console.log('='.repeat(60));
  console.log(`⏱️ Durée totale: ${duration.toFixed(1)}s`);
  console.log(`✅ CIs créés: ${entities.stats.cisCreated}`);
  console.log(`⏭️ CIs ignorés (existants): ${entities.stats.cisSkipped}`);
  console.log(`🔗 Relations créées: ${entities.stats.relationsCreated}`);
  console.log(`❌ Erreurs: ${entities.stats.errors}`);
  console.log(`⚡ Performance: ${cisPerSecond} CI/s, ${relationsPerSecond} relations/s`);

  console.log('\n📋 Détail par type de CI:');
  Object.entries(entities.stats.ciTypeStats).forEach(([type, stats]) => {
    const total = stats.created + stats.skipped;
    if (total > 0) {
      const percentage = ((stats.created / total) * 100).toFixed(1);
      console.log(
        `  - ${type}: ${total} total (✅ ${stats.created} créés [${percentage}%] | ⏭️ ${stats.skipped} ignorés)`,
      );
    }
  });

  console.log('\n🔍 Commandes de test suggérées:');
  console.log(`curl "${API_BASE_URL}/ci?limit=100" | jq '.data | length'`);
  console.log(`curl "${API_BASE_URL}/relations?limit=100" | jq '.data | length'`);
  console.log(`curl "${API_BASE_URL}/ci/1/relations/transitive?depth=3" | jq '.data | length'`);
}

/**
 * Fonction principale
 */
async function main() {
  console.log('🚀 GÉNÉRATION DE DONNÉES CMDB À GRANDE ÉCHELLE');
  console.log('='.repeat(60));
  console.log('🏢 Simulation: PME TechCorp Solutions (500 employés, 6 sites)');
  console.log(`🎯 Objectif: ~10 000 Configuration Items`);
  console.log(`📡 API: ${API_BASE_URL}`);
  console.log(`🔐 Skip JWT: ${SKIP_JWT}`);
  console.log(`📦 Batch size: ${BATCH_SIZE}`);
  console.log(`⏱️ Délai entre lots: ${BATCH_DELAY}ms`);

  entities.stats.startTime = Date.now();

  try {
    // Vérification API
    await apiCall('get', '/health');
    console.log('✅ Connexion API établie');

    // Setup initial
    await loadEnvironments();
    await setupClasses();
    await setupRelationTypes();
    await loadExistingCIs();

    // Génération des données
    await generateAndCreateAllCIs();
    displayIntermediateStats();

    await generateAndCreateRelations();

    entities.stats.endTime = Date.now();
    displayStatistics();

    console.log('\n🎉 GÉNÉRATION TERMINÉE AVEC SUCCÈS!');
    console.log('\n💡 Conseil: Utilisez les endpoints de recherche et de performance pour tester la charge.');
  } catch (error) {
    entities.stats.endTime = Date.now();
    console.error('\n❌ ERREUR LORS DE LA GÉNÉRATION:', error.message);
    displayStatistics();
    process.exit(1);
  }
}

// Vérifier si le script est exécuté directement
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, entities, CONFIG };
