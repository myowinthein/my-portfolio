import htmlIcon from "../../../public/assets/img/programming/html.svg";
import cssIcon from "../../../public/assets/img/programming/css.svg";
import bootstrapIcon from "../../../public/assets/img/programming/bootstrap.svg";
import tailwindIcon from "../../../public/assets/img/programming/tailwind.svg";
import elementuiIcon from "../../../public/assets/img/programming/element-plus.svg";

import javaScriptIcon from "../../../public/assets/img/programming/javascript.svg";
import typescriptIcon from "../../../public/assets/img/programming/typescript.svg";
import vueIcon from "../../../public/assets/img/programming/vue.svg";
import nuxtIcon from "../../../public/assets/img/programming/nuxt.svg";
import reactIcon from "../../../public/assets/img/programming/react.svg";
import nextIcon from "../../../public/assets/img/programming/next.svg";

import phpIcon from "../../../public/assets/img/programming/php.svg";
import laravelIcon from "../../../public/assets/img/programming/laravel.svg";
import nodeIcon from "../../../public/assets/img/programming/node.svg";
import expressIcon from "../../../public/assets/img/programming/express.svg";
import csharpIcon from "../../../public/assets/img/programming/csharp.svg";

import jestIcon from "../../../public/assets/img/programming/jest.svg";
import phpunitIcon from "../../../public/assets/img/programming/phpunit.svg";
import eslintIcon from "../../../public/assets/img/programming/eslint.svg";
import prettierIcon from "../../../public/assets/img/programming/prettier.svg";

import opencartIcon from "../../../public/assets/img/programming/opencart.svg";
import bagistoIcon from "../../../public/assets/img/programming/bagisto.svg";
import moodleIcon from "../../../public/assets/img/programming/moodle.svg";

import mysqlIcon from "../../../public/assets/img/programming/mysql.svg";
import mariadbIcon from "../../../public/assets/img/programming/mariadb.svg";
import postgresqlIcon from "../../../public/assets/img/programming/postgresql.svg";
import microsoftSQLServerIcon from "../../../public/assets/img/programming/microsoft-sql-server.svg";
import redisIcon from "../../../public/assets/img/programming/redis.svg";

import dockerIcon from "../../../public/assets/img/programming/docker.svg";
import landoIcon from "../../../public/assets/img/programming/lando.svg";
import githubActionsIcon from "../../../public/assets/img/programming/github-actions.svg";
import gitlabIcon from "../../../public/assets/img/programming/gitlab.svg";
import herokuIcon from "../../../public/assets/img/programming/heroku.svg";
import vercelIcon from "../../../public/assets/img/programming/vercel.svg";
import netlifyIcon from "../../../public/assets/img/programming/netlify.svg";
import nginxIcon from "../../../public/assets/img/programming/nginx.svg";
import apacheIcon from "../../../public/assets/img/programming/apache.svg";

import ec2Icon from "../../../public/assets/img/programming/ec2.svg";
import elasticBeanstalkIcon from "../../../public/assets/img/programming/elastic-beanstalk.svg";
import rdsIcon from "../../../public/assets/img/programming/rds.svg";
import sqsIcon from "../../../public/assets/img/programming/sqs.svg";
import sesIcon from "../../../public/assets/img/programming/ses.svg";
import elasticcacheIcon from "../../../public/assets/img/programming/elasticcache.svg";
import s3Icon from "../../../public/assets/img/programming/s3.svg";
import cloudfrontIcon from "../../../public/assets/img/programming/cloudfront.svg";
import route53Icon from "../../../public/assets/img/programming/route53.svg";
import iamIcon from "../../../public/assets/img/programming/iam.svg";
import cloudwatchIcon from "../../../public/assets/img/programming/cloudwatch.svg";
import snsIcon from "../../../public/assets/img/programming/sns.svg";
import kmsIcon from "../../../public/assets/img/programming/kms.svg";

import linuxIcon from "../../../public/assets/img/programming/linux.svg";
import bugsnagIcon from "../../../public/assets/img/programming/bugsnag.svg";

import certificateManagerIcon from "../../../public/assets/img/programming/certificate-manager.svg";
import elasticTranscoderIcon from "../../../public/assets/img/programming/elastic-transcoder.svg";
import iamIdentityCenterIcon from "../../../public/assets/img/programming/iam-identity-center.svg";

import stripeIcon from "../../../public/assets/img/programming/stripe.svg";
import revenueCatIcon from "../../../public/assets/img/programming/revenuecat.svg";
import ipay88Icon from "../../../public/assets/img/programming/ipay88.svg";
import hubspotIcon from "../../../public/assets/img/programming/hubspot.svg";
import firebaseIcon from "../../../public/assets/img/programming/firebase.svg";
import intercomIcon from "../../../public/assets/img/programming/intercom.svg";
import pusherIcon from "../../../public/assets/img/programming/pusher.svg";
import socketioIcon from "../../../public/assets/img/programming/socket-io.svg";

const skillSets = [
    {
      title: 'Backend',
      skills: [
        { icon: phpIcon, name: 'PHP', iconScale: 1.125, core: true },
        { icon: laravelIcon, name: 'Laravel', core: true },
        { icon: nodeIcon, name: 'Node.js' },
        { icon: expressIcon, name: 'Express.js' },
        { icon: csharpIcon, name: 'C#' },
      ]
    },
    {
      title: 'Frontend',
      skills: [
        { icon: javaScriptIcon, name: 'JavaScript', core: true },
        { icon: vueIcon, name: 'Vue.js', core: true },
        { icon: nuxtIcon, name: 'Nuxt.js', iconScale: 1.125, core: true },
        { icon: typescriptIcon, name: 'TypeScript' },
        { icon: reactIcon, name: 'React.js' },
        { icon: nextIcon, name: 'Next.js' },
        { icon: htmlIcon, name: 'HTML' },
        { icon: cssIcon, name: 'CSS' },
        { icon: tailwindIcon, name: 'Tailwind CSS' },
        { icon: bootstrapIcon, name: 'Bootstrap' },
        { icon: elementuiIcon, name: 'Element Plus' },
      ]
    },
    {
      title: 'Databases & Caching',
      skills: [
        { icon: mysqlIcon, name: 'MySQL', lightSurface: true, iconScale: 1.125, core: true },
        { icon: postgresqlIcon, name: 'PostgreSQL', core: true },
        { icon: mariadbIcon, name: 'MariaDB', lightSurface: true },
        { icon: microsoftSQLServerIcon, name: 'Microsoft SQL Server', softEdge: true, iconScale: 1.125 },
        { icon: redisIcon, name: 'Redis' },
      ]
    },
    {
      title: 'Cloud (AWS)',
      compact: true,
      skills: [
        { icon: ec2Icon, name: 'EC2' },
        { icon: elasticBeanstalkIcon, name: 'Elastic Beanstalk' },
        { icon: s3Icon, name: 'S3' },
        { icon: rdsIcon, name: 'RDS' },
        { icon: elasticcacheIcon, name: 'ElastiCache' },
        { icon: cloudfrontIcon, name: 'CloudFront' },
        { icon: route53Icon, name: 'Route53' },
        { icon: sqsIcon, name: 'SQS' },
        { icon: snsIcon, name: 'SNS' },
        { icon: sesIcon, name: 'SES' },
        { icon: iamIcon, name: 'IAM' },
        { icon: iamIdentityCenterIcon, name: 'IAM Identity Center' },
        { icon: kmsIcon, name: 'KMS' },
        { icon: certificateManagerIcon, name: 'Certificate Manager' },
        { icon: cloudwatchIcon, name: 'CloudWatch' },
        { icon: elasticTranscoderIcon, name: 'Elastic Transcoder' },
      ]
    },
    {
      title: 'DevOps & Reliability',
      skills: [
        { icon: dockerIcon, name: 'Docker' },
        { icon: linuxIcon, name: 'Linux' },
        { icon: nginxIcon, name: 'Nginx' },
        { icon: apacheIcon, name: 'Apache' },
        { icon: githubActionsIcon, name: 'GitHub Actions', softEdge: true },
        { icon: gitlabIcon, name: 'GitLab CI/CD' },
        { icon: vercelIcon, name: 'Vercel', lightSurface: true },
        { icon: netlifyIcon, name: 'Netlify' },
        { icon: herokuIcon, name: 'Heroku', softEdge: true },
        { icon: bugsnagIcon, name: 'Bugsnag' },
        { icon: landoIcon, name: 'Lando' },
      ]
    },
    {
      title: 'Testing & Code Quality',
      skills: [
        { icon: phpunitIcon, name: 'PHPUnit' },
        { icon: jestIcon, name: 'Jest' },
        { icon: eslintIcon, name: 'ESLint' },
        { icon: prettierIcon, name: 'Prettier' },
      ]
    },
    {
      title: 'Integrations & Platforms',
      skills: [
        { icon: stripeIcon, name: 'Stripe' },
        { icon: revenueCatIcon, name: 'RevenueCat' },
        { icon: ipay88Icon, name: 'iPay88' },
        { icon: hubspotIcon, name: 'HubSpot' },
        { icon: intercomIcon, name: 'Intercom', softEdge: true },
        { icon: socketioIcon, name: 'Socket.io', softEdge: true },
        { icon: pusherIcon, name: 'Pusher', lightSurface: true },
        { icon: firebaseIcon, name: 'Firebase' },
      ]
    },
    {
      title: 'CMS & E-commerce',
      skills: [
        { icon: moodleIcon, name: 'Moodle' },
        { icon: opencartIcon, name: 'OpenCart' },
        { icon: bagistoIcon, name: 'Bagisto' },
      ]
    },
];

export default skillSets;
