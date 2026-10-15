import { useEffect, useState } from 'react';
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
  Field,
  Flex,
  Grid,
  Loader,
  SingleSelect,
  SingleSelectOption,
  Typography,
} from '@strapi/design-system';
import { Image, Images } from '@strapi/icons';
import { Layouts, Page, useFetchClient, useStrapiApp } from '@strapi/strapi/admin';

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
    <Page.Main>
      <Page.Title>Component previews</Page.Title>
      <Layouts.Header
        title="Component previews"
        subtitle="Choose an image for a component to make it easier to recognize in the Content-Type Builder."
      />

      <Layouts.Content>
        <Flex direction="column" gap={5}>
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
                    Pick a component, choose an image from the Media Library, and
                    save it as the component thumbnail. The image is copied into
                    this project so Strapi can serve it as a preview.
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
              title="Preview updated"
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
            <Grid.Root gridCols={3} gap={5}>
              <Grid.Item col={1}>
                <Card>
                  <CardHeader padding={5} direction="column" alignItems="flex-start" gap={1}>
                    <CardTitle tag="h2" variant="delta">
                      Choose a component
                    </CardTitle>
                    <Typography variant="pi" textColor="neutral600">
                      Select which component you want to update.
                    </Typography>
                  </CardHeader>
                  <CardContent padding={5} paddingTop={0}>
                    <Field.Root name="component">
                      <Field.Label>Component</Field.Label>
                      <SingleSelect
                        aria-label="Component"
                        value={componentUid}
                        onChange={(value) => {
                          setComponentUid(String(value));
                          setAsset(null);
                          setError('');
                          setNotice('');
                        }}
                      >
                        {components.map((component) => (
                          <SingleSelectOption key={component.uid} value={component.uid}>
                            {component.displayName} ({component.uid})
                          </SingleSelectOption>
                        ))}
                      </SingleSelect>
                    </Field.Root>
                    {selectedComponent && (
                      <Box marginTop={4}>
                        <Typography variant="sigma" textColor="neutral600">
                          COMPONENT UID
                        </Typography>
                        <Typography variant="pi" textColor="neutral800">
                          {selectedComponent.uid}
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid.Item>

              <Grid.Item col={2}>
                <Card>
                  <CardHeader padding={5} justifyContent="space-between">
                    <Box>
                      <CardTitle tag="h2" variant="delta">
                        Preview image
                      </CardTitle>
                      <Typography variant="pi" textColor="neutral600">
                        This thumbnail appears in the component picker.
                      </Typography>
                    </Box>
                    <Badge
                      variant={
                        asset ? 'warning' : selectedComponent?.preview ? 'success' : 'neutral'
                      }
                    >
                      {asset ? 'Unsaved change' : selectedComponent?.preview ? 'Image set' : 'No image'}
                    </Badge>
                  </CardHeader>
                  <CardContent padding={5} paddingTop={0}>
                    <Flex
                      alignItems="center"
                      justifyContent="center"
                      background="neutral100"
                      hasRadius
                      minHeight="240px"
                      padding={4}
                    >
                      {asset?.url || selectedComponent?.preview ? (
                        <Box
                          as="img"
                          src={asset?.url ?? selectedComponent.preview}
                          alt={asset?.name ?? `${selectedComponent.displayName} preview`}
                          maxWidth="100%"
                          maxHeight="240px"
                          objectFit="contain"
                        />
                      ) : (
                        <Flex direction="column" alignItems="center" gap={3}>
                          <Image width="32px" height="32px" />
                          <Typography variant="pi" textColor="neutral600">
                            Choose an image to see a preview here.
                          </Typography>
                        </Flex>
                      )}
                    </Flex>

                    <Flex gap={3} marginTop={5} wrap="wrap">
                      <Button
                        variant="secondary"
                        startIcon={<Images />}
                        onClick={() => {
                          setError('');
                          setIsMediaLibraryOpen(true);
                        }}
                        disabled={isSaving}
                      >
                        Select image
                      </Button>

                      {asset && (
                        <Button
                          onClick={() => savePreview(asset.id)}
                          loading={isSaving}
                          disabled={isSaving}
                        >
                          Save preview
                        </Button>
                      )}

                      {selectedComponent?.preview && !asset && (
                        <Button
                          variant="danger"
                          onClick={() => savePreview(null)}
                          loading={isSaving}
                          disabled={isSaving}
                        >
                          Remove preview
                        </Button>
                      )}
                    </Flex>
                  </CardContent>
                </Card>
              </Grid.Item>
            </Grid.Root>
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
