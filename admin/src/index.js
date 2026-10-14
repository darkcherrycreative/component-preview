import { Images } from '@strapi/icons';

const pluginId = 'component-preview';

export default {
  register(app) {
    app.addMenuLink({
      to: `plugins/${pluginId}`,
      icon: Images,
      intlLabel: {
        id: `${pluginId}.plugin.name`,
        defaultMessage: 'Component Previews',
      },
      permissions: [
        {
          action: 'plugin::content-type-builder.read',
          subject: null,
        },
      ],
      Component: () => import('./pages/App'),
    });

    app.registerPlugin({
      id: pluginId,
      name: 'Component Previews',
    });
  },
};
