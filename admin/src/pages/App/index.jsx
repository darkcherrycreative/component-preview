import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyStateLayout,
  Flex,
  Grid,
  Loader,
  Tabs,
  Typography,
} from '@strapi/design-system';
import { Image, Images } from '@strapi/icons';
import { Layouts, Page, useFetchClient, useStrapiApp } from '@strapi/strapi/admin';

const previewImageExtensions = new Set([
  '.avif',
  '.gif',
  '.jpeg',
  '.jpg',
  '.png',
  '.webp',
]);

const ComponentPreviews = () => {
  const { get, post, put } = useFetchClient();
  const MediaLibraryDialog = useStrapiApp(
    'ComponentPreviews',
    (state) => state.components['media-library']
  );
  const [components, setComponents] = useState([]);
  const [componentUid, setComponentUid] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [asset, setAsset] = useState(null);
  const [isMediaLibraryOpen, setIsMediaLibraryOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const uploadInputRef = useRef(null);
  const uploadComponentUidRef = useRef('');

  const groupedComponents = components.reduce((groups, component) => {
    groups[component.category] ??= [];
    groups[component.category].push(component);
    return groups;
  }, {});
  const categories = Object.keys(groupedComponents).sort((left, right) =>
    left.localeCompare(right)
  );
  const selectedCategory = categories.includes(activeCategory)
    ? activeCategory
    : categories[0] ?? '';

  Object.values(groupedComponents).forEach((categoryComponents) => {
    categoryComponents.sort(
      (left, right) =>
        left.displayName.localeCompare(right.displayName) ||
        left.uid.localeCompare(right.uid)
    );
  });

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

  const savePreview = async (uid, fileId) => {
    if (!uid) {
      return;
    }

    setIsSaving(true);
    setError('');
    setNotice('');

    try {
      const { data } = await put('/component-preview/components', {
        uid,
        fileId,
      });

      setComponents((currentComponents) =>
        currentComponents.map((component) =>
          component.uid === uid
            ? { ...component, preview: data.data.preview }
            : component
        )
      );
      setAsset(null);
      setNotice(
        fileId === null
          ? 'Component preview removed.'
          : 'Component preview saved.'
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

  const openMediaLibrary = (uid) => {
    setComponentUid(uid);
    setAsset(null);
    setError('');
    setNotice('');
    setIsMediaLibraryOpen(true);
  };

  const openLocalFilePicker = (uid) => {
    setComponentUid(uid);
    setAsset(null);
    setError('');
    setNotice('');
    uploadComponentUidRef.current = uid;
    uploadInputRef.current?.click();
  };

  const uploadLocalImage = async (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    const uid = uploadComponentUidRef.current;

    if (!file || !uid) {
      return;
    }

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!file.type.startsWith('image/') || !previewImageExtensions.has(extension)) {
      setError('Choose an AVIF, GIF, JPEG, PNG, or WebP image.');
      return;
    }

    setIsUploading(true);
    setError('');
    setNotice('');

    try {
      const formData = new FormData();
      formData.append('files', file);
      formData.append(
        'fileInfo',
        JSON.stringify({
          name: file.name,
          caption: null,
          alternativeText: null,
          folder: null,
        })
      );

      const { data } = await post('/upload/files', formData);
      if (!data?.id || !data.url) {
        throw new Error('The Media Library did not return the uploaded image.');
      }

      setAsset(data);
      setNotice('Image uploaded. Save it to use it as this component preview.');
    } catch (uploadError) {
      setError(
        uploadError.response?.data?.error?.message ??
          uploadError.response?.data?.error ??
          uploadError.message ??
          'Unable to upload the image.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Page.Main>
      <Page.Title>Component previews</Page.Title>
      <Layouts.Header
        title="Component previews"
        subtitle="Choose or upload an image for a component to make it easier to recognize in the Content-Type Builder."
      />

      <Layouts.Content>
        <Flex direction="column" gap={5}>
          <input
            ref={uploadInputRef}
            type="file"
            accept=".avif,.gif,.jpeg,.jpg,.png,.webp"
            hidden
            onChange={uploadLocalImage}
          />
          <Card>
            <CardContent padding={5}>
              <Flex alignItems="center" gap={4}>
                <Box
                  padding={3}
                  background="primary100"
                  hasRadius
                  aria-hidden="true"
                >
                  <Images width="24px" height="24px" />
                </Box>
                <Box>
                  <Typography variant="delta" tag="h2">
                    Make components easier to find
                  </Typography>
                  <Typography variant="pi" textColor="neutral600">
                    Choose or upload an image for a component. The image is
                    copied into this project so Strapi can serve it as a preview.
                  </Typography>
                </Box>
                <Badge variant="primary" size="S">
                  {components.length} {components.length === 1 ? 'component' : 'components'}
                </Badge>
              </Flex>
            </CardContent>
          </Card>

          {error && (
            <Alert
              variant="danger"
              title="Unable to complete the request"
              closeLabel="Dismiss error"
              onClose={() => setError('')}
            >
              {error}
            </Alert>
          )}
          {notice && (
            <Alert
              variant="success"
              title="Action completed"
              closeLabel="Dismiss notification"
              onClose={() => setNotice('')}
            >
              {notice}
            </Alert>
          )}

          {isLoading ? (
            <Flex justifyContent="center" padding={8}>
              <Loader>Loading components</Loader>
            </Flex>
          ) : components.length === 0 ? (
            <EmptyStateLayout
              icon={<Image />}
              content="No components were found in this project."
            />
          ) : (
            <Tabs.Root value={selectedCategory} onValueChange={setActiveCategory}>
              <Tabs.List aria-label="Component categories">
                {categories.map((category) => (
                  <Tabs.Trigger key={category} value={category}>
                    {category
                      .replace(/[-_]/g, ' ')
                      .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              {categories.map((category) => (
                <Tabs.Content key={category} value={category}>
                  <Grid.Root
                    gridCols={3}
                    gap={5}
                    style={{
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gridAutoRows: '1fr',
                    }}
                  >
                    {groupedComponents[category].map((component) => {
                      const draftAsset =
                        componentUid === component.uid ? asset : null;
                      const preview = draftAsset?.url ?? component.preview;
                      const isBusy = isSaving || isUploading;

                      return (
                        <Grid.Item
                          key={component.uid}
                          col={1}
                          style={{ minWidth: 0 }}
                        >
                          <Card
                            style={{
                              width: '100%',
                              height: '100%',
                              minWidth: 0,
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            <CardHeader
                              padding={4}
                              direction="column"
                              alignItems="flex-start"
                              gap={1}
                            >
                              <Flex
                                alignItems="center"
                                justifyContent="space-between"
                                width="100%"
                                gap={2}
                              >
                                <CardTitle tag="h2" variant="delta">
                                  {component.displayName}
                                </CardTitle>
                                <Badge
                                  variant={
                                    draftAsset
                                      ? 'warning'
                                      : component.preview
                                        ? 'success'
                                        : 'neutral'
                                  }
                                >
                                  {draftAsset
                                    ? 'Unsaved change'
                                    : component.preview
                                      ? 'Image set'
                                      : 'No image'}
                                </Badge>
                              </Flex>
                              <Typography variant="pi" textColor="neutral600">
                                {component.uid}
                              </Typography>
                            </CardHeader>
                            <CardContent
                              padding={4}
                              paddingTop={0}
                              style={{
                                display: 'flex',
                                flex: 1,
                                flexDirection: 'column',
                              }}
                            >
                              <Flex
                                alignItems="center"
                                justifyContent="center"
                                background="neutral100"
                                hasRadius
                                height="180px"
                                width="100%"
                                padding={3}
                              >
                                {preview ? (
                                  <Box
                                    as="img"
                                    src={preview}
                                    alt={`${component.displayName} preview`}
                                    maxWidth="100%"
                                    maxHeight="180px"
                                    objectFit="contain"
                                  />
                                ) : (
                                  <Flex direction="column" alignItems="center" gap={2}>
                                    <Image width="32px" height="32px" />
                                    <Typography variant="pi" textColor="neutral600">
                                      No preview image
                                    </Typography>
                                  </Flex>
                                )}
                              </Flex>

                              <Flex
                                gap={3}
                                marginTop="auto"
                                paddingTop={4}
                                wrap="wrap"
                              >
                                <Button
                                  variant="secondary"
                                  startIcon={<Images />}
                                  onClick={() => openMediaLibrary(component.uid)}
                                  disabled={isBusy}
                                >
                                  Media Library
                                </Button>
                                <Button
                                  variant="secondary"
                                  loading={isUploading && componentUid === component.uid}
                                  onClick={() => openLocalFilePicker(component.uid)}
                                  disabled={isBusy}
                                >
                                  Upload from device
                                </Button>
                                {draftAsset && (
                                  <Button
                                    onClick={() => savePreview(component.uid, draftAsset.id)}
                                    loading={isSaving}
                                    disabled={isBusy}
                                  >
                                    Save preview
                                  </Button>
                                )}
                                {component.preview && !draftAsset && (
                                  <Button
                                    variant="danger"
                                    onClick={() => savePreview(component.uid, null)}
                                    loading={isSaving}
                                    disabled={isBusy}
                                  >
                                    Remove preview
                                  </Button>
                                )}
                              </Flex>
                            </CardContent>
                          </Card>
                        </Grid.Item>
                      );
                    })}
                  </Grid.Root>
                </Tabs.Content>
              ))}
            </Tabs.Root>
          )}
        </Flex>
      </Layouts.Content>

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
    </Page.Main>
  );
};

export default ComponentPreviews;
