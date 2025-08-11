-- Script d'initialisation PostgreSQL pour CMDB et Keycloak
-- Ce script crée les bases de données nécessaires lors du premier démarrage

-- Créer la base de données Keycloak
CREATE DATABASE keycloak;

-- Optionnel : créer des utilisateurs séparés pour plus de sécurité
-- CREATE USER keycloak_user WITH PASSWORD 'keycloak_password';
-- GRANT ALL PRIVILEGES ON DATABASE keycloak TO keycloak_user;

-- La base cmdb est déjà créée via POSTGRES_DB dans docker-compose.yml
