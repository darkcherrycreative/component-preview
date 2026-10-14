# Component Previews

This Strapi 5 plugin lets an administrator choose a component preview image from
the Media Library using the **Component Previews** admin page. The Content-Type
Builder does not expose a supported extension point inside its component edit
modal, so this plugin provides a dedicated page alongside it. The plugin copies
local-provider images into
`public/_component-previews/` and writes the resulting path to the component's
`info.preview` schema setting. Strapi reloads after a change so the Content-Type
Builder and dynamic zone picker can use the updated schema.

The Content-Type Builder read permission is required. Changes can only be made
in development mode. The plugin currently supports images stored by Strapi's
local upload provider; remote upload providers are not copied into the project.

Preview files are generated at runtime and should be committed with the updated
component schema when you want the preview to be available in other environments.
