'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const previewDirectory = '_component-previews';
const imageExtensions = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp']);

const getComponentSchemaPath = (component, appRoot) => {
  if (
    typeof component.category !== 'string' ||
    typeof component.modelName !== 'string' ||
    !/^[\w-]+$/.test(component.category) ||
    !/^[\w-]+$/.test(component.modelName)
  ) {
    throw new Error(`Component "${component.uid}" has an unsupported schema path.`);
  }

  const componentsDirectory = path.resolve(appRoot, 'src', 'components');
  const schemaPath = path.resolve(
    componentsDirectory,
    component.category,
    `${component.modelName}.json`
  );

  if (!schemaPath.startsWith(`${componentsDirectory}${path.sep}`)) {
    throw new Error(`Component "${component.uid}" has an invalid schema path.`);
  }

  return schemaPath;
};

const readSchema = async (component, appRoot) => {
  const schemaPath = getComponentSchemaPath(component, appRoot);
  const contents = await fs.readFile(schemaPath, 'utf8');
  const schema = JSON.parse(contents);

  if (!schema.info || typeof schema.info !== 'object') {
    throw new Error(`Component "${component.uid}" has no valid info object.`);
  }

  return { schema, schemaPath };
};

const getManagedPreviewFile = (preview, publicDirectoryPath) => {
  if (typeof preview !== 'string') {
    return null;
  }

  let previewPath;
  try {
    previewPath = new URL(preview, 'http://localhost').pathname;
  } catch {
    return null;
  }

  const expectedPrefix = `/${previewDirectory}/`;
  if (!previewPath.startsWith(expectedPrefix)) {
    return null;
  }

  const fileName = path.basename(previewPath);
  if (!fileName || fileName === '.' || fileName === '..') {
    return null;
  }

  return path.resolve(publicDirectoryPath, previewDirectory, fileName);
};

const getUploadSourcePath = (file, publicDirectoryPath) => {
  if (file.provider !== 'local' || typeof file.url !== 'string') {
    throw new Error('Only images stored by Strapi’s local upload provider can be used.');
  }

  let uploadUrl;
  try {
    uploadUrl = new URL(file.url, 'http://localhost');
  } catch {
    throw new Error('The selected image has an invalid Media Library URL.');
  }

  if (uploadUrl.origin !== 'http://localhost' || !uploadUrl.pathname.startsWith('/uploads/')) {
    throw new Error('The selected image is not stored in Strapi’s local uploads directory.');
  }

  const uploadsDirectory = path.resolve(publicDirectoryPath, 'uploads');
  const sourcePath = path.resolve(publicDirectoryPath, `.${decodeURIComponent(uploadUrl.pathname)}`);

  if (!sourcePath.startsWith(`${uploadsDirectory}${path.sep}`)) {
    throw new Error('The selected image path is invalid.');
  }

  return sourcePath;
};

module.exports = ({ strapi }) => ({
  async find(ctx) {
    const components = Object.entries(strapi.components)
      .filter(
        ([uid, component]) =>
          /^[\w-]+\.[\w-]+$/.test(uid) &&
          /^[\w-]+$/.test(component.category ?? '') &&
          /^[\w-]+$/.test(component.modelName ?? '')
      )
      .map(([uid, component]) => ({
        uid,
        category: component.category,
        displayName: component.info?.displayName ?? component.modelName ?? uid,
        preview: component.info?.preview ?? null,
      }))
      .sort((left, right) => left.displayName.localeCompare(right.displayName));

    ctx.body = { data: components };
  },

  async update(ctx) {
    if (strapi.config.get('autoReload') !== true) {
      return ctx.forbidden(
        'Component previews can only be changed when Strapi auto-reload is enabled.'
      );
    }

    const { uid, fileId } = ctx.request.body ?? {};
    const component = typeof uid === 'string' ? strapi.components[uid] : null;
    if (!component) {
      return ctx.notFound('Component not found.');
    }

    if (
      fileId !== null &&
      (!Number.isSafeInteger(Number(fileId)) || Number(fileId) < 1)
    ) {
      return ctx.badRequest('Select an image from the Media Library.');
    }

    const { schema, schemaPath } = await readSchema(component, strapi.dirs.app.root);
    const previousPreview = schema.info.preview;
    const publicDirectoryPath = strapi.dirs.static.public;
    let newPreviewFile = null;

    if (fileId === null) {
      delete schema.info.preview;
    } else {
      const file = await strapi.db.query('plugin::upload.file').findOne({
        where: { id: Number(fileId) },
      });

      if (!file) {
        return ctx.badRequest('The selected Media Library image no longer exists.');
      }

      if (typeof file.mime !== 'string' || !file.mime.startsWith('image/')) {
        return ctx.badRequest('Select an image from the Media Library.');
      }

      const extension = path.extname(file.name ?? '').toLowerCase();
      if (!imageExtensions.has(extension)) {
        return ctx.badRequest('This image format cannot be used as a component preview.');
      }

      const sourcePath = getUploadSourcePath(file, publicDirectoryPath);
      const previewFileName = `${randomUUID()}${extension}`;
      const destinationDirectory = path.resolve(publicDirectoryPath, previewDirectory);
      newPreviewFile = path.join(destinationDirectory, previewFileName);

      await fs.mkdir(destinationDirectory, { recursive: true });
      await fs.copyFile(sourcePath, newPreviewFile);
      schema.info.preview = `/${previewDirectory}/${previewFileName}`;
    }

    strapi.reload.isWatching = false;
    try {
      await fs.writeFile(schemaPath, `${JSON.stringify(schema, null, 2)}\n`, 'utf8');

      if (schema.info.preview === undefined) {
        delete component.info.preview;
      } else {
        component.info.preview = schema.info.preview;
      }
    } catch (error) {
      strapi.reload.resumeWatching();
      if (newPreviewFile) {
        await fs.rm(newPreviewFile, { force: true });
      }
      throw error;
    }
    strapi.reload.isWatching = true;

    const previousPreviewFile = getManagedPreviewFile(previousPreview, publicDirectoryPath);
    if (previousPreviewFile && previousPreviewFile !== newPreviewFile) {
      await fs.rm(previousPreviewFile, { force: true });
    }

    ctx.body = {
      data: {
        uid,
        preview: schema.info.preview ?? null,
      },
    };
  },
});
