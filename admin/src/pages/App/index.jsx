import { useEffect, useState } from 'react';
import { useFetchClient, useStrapiApp } from '@strapi/admin/strapi-admin';

const pageStyle = {
  maxWidth: 960,
  margin: '0 auto',
  padding: 32,
};

const controlStyle = {
  display: 'block',
  width: '100%',
  maxWidth: 520,
  marginTop: 8,
  padding: '10px 12px',
};

const ComponentPreviews = () => {
  const { get, put } = useFetchClient();
  const MediaLibraryDialog = useStrapiApp(
    'ComponentPreviews',
    (state) => state.components['media-library']
  );
  const [components, setComponents] = useState([]);
  const [componentUid, setComponentUid] = useState('');
  const [asset, setAsset] = useState(null);
  const [isMediaLibraryOpen, setIsMediaLibraryOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedComponent = components.find(({ uid }) => uid === componentUid);

  useEffect(() => {
    let isMounted = true;

    get('/component-preview/components')
      .then(({ data }) => {
        if (!isMounted) {
          return;
        }

        const items = data.data;
        setComponents(items);
        setComponentUid((currentUid) =>
          items.some(({ uid }) => uid === currentUid)
            ? currentUid
            : items[0]?.uid ?? ''
        );
      })
      .catch((loadError) => {
        if (isMounted) {
          setError(
            loadError.response?.data?.error?.message ??
              loadError.message ??
              'Unable to load components.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [get]);

  const savePreview = async (fileId) => {
    if (!componentUid) {
      return;
    }

    setIsSaving(true);
    setError('');
    setNotice('');

    try {
      const { data } = await put('/component-preview/components', {
        uid: componentUid,
        fileId,
      });

      setComponents((currentComponents) =>
        currentComponents.map((component) =>
          component.uid === componentUid
            ? { ...component, preview: data.data.preview }
            : component
        )
      );
      setAsset(null);
      setNotice(
        fileId === null
          ? 'Component preview removed. Strapi is reloading.'
          : 'Component preview saved. Strapi is reloading.'
      );
    } catch (saveError) {
      setError(
        saveError.response?.data?.error?.message ??
          saveError.response?.data?.error ??
          saveError.message ??
          'Unable to save the component preview.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main style={pageStyle}>
      <h1>Component previews</h1>
      <p>
        Choose a component and select an image from the Media Library. The
        selected image is copied into the project&apos;s public directory so
        Strapi can serve it as a component preview.
      </p>

      {error && (
        <p role="alert" style={{ color: '#b42318' }}>
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}

      {isLoading ? (
        <p>Loading components…</p>
      ) : components.length === 0 ? (
        <p>No components were found.</p>
      ) : (
        <>
          <label htmlFor="component-preview-component">
            Component
            <select
              id="component-preview-component"
              value={componentUid}
              onChange={(event) => {
                setComponentUid(event.target.value);
                setAsset(null);
                setError('');
                setNotice('');
              }}
              style={controlStyle}
            >
              {components.map((component) => (
                <option key={component.uid} value={component.uid}>
                  {component.displayName} ({component.uid})
                </option>
              ))}
            </select>
          </label>

          <section aria-label="Selected component preview" style={{ marginTop: 24 }}>
            <h2>Thumbnail</h2>
            {asset?.url || selectedComponent?.preview ? (
              <img
                src={asset?.url ?? selectedComponent.preview}
                alt={asset?.name ?? `${selectedComponent.displayName} preview`}
                style={{
                  display: 'block',
                  maxWidth: 320,
                  maxHeight: 200,
                  objectFit: 'contain',
                  marginBottom: 16,
                }}
              />
            ) : (
              <p>No preview image is set.</p>
            )}

            <button
              type="button"
              onClick={() => {
                setError('');
                setIsMediaLibraryOpen(true);
              }}
              disabled={isSaving}
              style={{ marginRight: 8, padding: '10px 14px' }}
            >
              Select image
            </button>

            {asset && (
              <button
                type="button"
                onClick={() => savePreview(asset.id)}
                disabled={isSaving}
                style={{ marginRight: 8, padding: '10px 14px' }}
              >
                {isSaving ? 'Saving…' : 'Save preview'}
              </button>
            )}

            {selectedComponent?.preview && !asset && (
              <button
                type="button"
                onClick={() => savePreview(null)}
                disabled={isSaving}
                style={{ padding: '10px 14px' }}
              >
                Remove preview
              </button>
            )}
          </section>
        </>
      )}

      {isMediaLibraryOpen && MediaLibraryDialog && (
        <MediaLibraryDialog
          allowedTypes={['images']}
          multiple={false}
          onClose={() => setIsMediaLibraryOpen(false)}
          onSelectAssets={(assets) => {
            setAsset(assets[0] ?? null);
            setIsMediaLibraryOpen(false);
          }}
        />
      )}
    </main>
  );
};

export default ComponentPreviews;
