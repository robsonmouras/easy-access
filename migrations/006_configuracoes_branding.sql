-- ═══════════════════════════════════════════════════════
-- 006: Configurações (marca do sistema + conta do usuário)
-- Seguro re-executar.
-- ═══════════════════════════════════════════════════════

-- 1. Configurações gerais do sistema (uma linha só, id = 1)
CREATE TABLE IF NOT EXISTS app_settings (
  id          INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  app_name    TEXT NOT NULL DEFAULT 'Easy Access',
  logo_url    TEXT,
  theme       JSONB,
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

INSERT INTO app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS update_app_settings_updated_at ON app_settings;
CREATE TRIGGER update_app_settings_updated_at BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Leitura pública: a tela de login precisa do logo e do nome antes de autenticar
DROP POLICY IF EXISTS "app_settings_select" ON app_settings;
CREATE POLICY "app_settings_select" ON app_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "app_settings_update" ON app_settings;
CREATE POLICY "app_settings_update" ON app_settings
  FOR UPDATE USING (is_super_admin(auth.uid())) WITH CHECK (is_super_admin(auth.uid()));


-- 2. Bucket público para o logo
INSERT INTO storage.buckets (id, name, public)
VALUES ('branding', 'branding', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "branding_read"   ON storage.objects;
DROP POLICY IF EXISTS "branding_insert" ON storage.objects;
DROP POLICY IF EXISTS "branding_update" ON storage.objects;
DROP POLICY IF EXISTS "branding_delete" ON storage.objects;

CREATE POLICY "branding_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'branding');
CREATE POLICY "branding_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'branding' AND is_super_admin(auth.uid()));
CREATE POLICY "branding_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'branding' AND is_super_admin(auth.uid()));
CREATE POLICY "branding_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'branding' AND is_super_admin(auth.uid()));


-- 3. Proteção: usuário comum editando o PRÓPRIO perfil só pode mudar o nome.
--    A policy "Users can update own profile" não restringe colunas, então sem isto
--    qualquer usuário conseguiria se promover a Super Admin pelo console do navegador.
CREATE OR REPLACE FUNCTION protect_own_profile_columns()
RETURNS TRIGGER AS $$
BEGIN
  -- Chamadas sem usuário (SQL Editor, service role) e Super Admins passam direto
  IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF auth.uid() = OLD.id THEN
    IF NEW.role                    IS DISTINCT FROM OLD.role
    OR NEW.status                  IS DISTINCT FROM OLD.status
    OR NEW.is_super_admin          IS DISTINCT FROM OLD.is_super_admin
    OR NEW.cargo_id                IS DISTINCT FROM OLD.cargo_id
    OR NEW.custom_access_enabled   IS DISTINCT FROM OLD.custom_access_enabled
    OR NEW.pode_ver_todas_empresas IS DISTINCT FROM OLD.pode_ver_todas_empresas
    OR NEW.pode_criar_empresa      IS DISTINCT FROM OLD.pode_criar_empresa
    OR NEW.pode_editar_empresa     IS DISTINCT FROM OLD.pode_editar_empresa
    OR NEW.pode_excluir_empresa    IS DISTINCT FROM OLD.pode_excluir_empresa
    OR NEW.pode_criar_credencial   IS DISTINCT FROM OLD.pode_criar_credencial
    OR NEW.pode_editar_credencial  IS DISTINCT FROM OLD.pode_editar_credencial
    OR NEW.pode_excluir_credencial IS DISTINCT FROM OLD.pode_excluir_credencial
    OR NEW.invited_by_id           IS DISTINCT FROM OLD.invited_by_id
    OR NEW.email                   IS DISTINCT FROM OLD.email
    THEN
      RAISE EXCEPTION 'Você só pode alterar o próprio nome.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS protect_own_profile ON user_profiles;
CREATE TRIGGER protect_own_profile BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION protect_own_profile_columns();


-- 4. Sincroniza o email do perfil quando o usuário confirma a troca no Auth
CREATE OR REPLACE FUNCTION sync_profile_email()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    UPDATE public.user_profiles SET email = NEW.email WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_email_change ON auth.users;
CREATE TRIGGER on_auth_email_change AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION sync_profile_email();
