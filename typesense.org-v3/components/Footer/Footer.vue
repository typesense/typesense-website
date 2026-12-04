<script lang="ts" setup>
import Slack from "@/assets/icons/slack.svg";
import Github from "@/assets/icons/github.svg";
import Linkedin from "@/assets/icons/linkedin.svg";
import X from "@/assets/icons/x.svg";

const runtimeConfig = useRuntimeConfig();
const GITHUB_LINK = "https://github.com/typesense";
const SLACK_LINK = "https://typesense.link/slack-community";
const LINKEDIN_LINK = "https://www.linkedin.com/company/typesense/";
const X_LINK = "https://x.com/typesense";

const pages = [
  { name: "Home", link: "/" },
  { name: "About", link: "/about" },
  { name: "Downloads", link: "/downloads" },
  { name: "Documentation", link: `${runtimeConfig.public.baseUrl}/docs` },
  { name: "Roadmap", link: `https://github.com/orgs/typesense/projects/1` },
  { name: "Pricing", link: "https://cloud.typesense.org/pricing" },
  { name: "Blog", link: `${runtimeConfig.public.baseUrl}/blog` },
  { name: "Learn Search", link: `${runtimeConfig.public.baseUrl}/learn/` },
  {
    name: "Compare Search Engines",
    link: "/typesense-vs-algolia-vs-elasticsearch-vs-meilisearch/",
  },
  { name: "Typesense vs Algolia", link: "/typesense-vs-algolia/" },
  {
    name: "Typesense vs Elasticsearch",
    link: "/typesense-vs-elasticsearch/",
  },
  { name: "Typesense vs Meilisearch", link: "/typesense-vs-meilisearch/" },
  {
    name: "Algolia vs Elasticsearch",
    link: "/algolia-vs-elasticsearch/",
  },
  {
    name: "Elasticsearch Alternatives",
    link: "/elasticsearch-alternatives/",
  },
  { name: "Typesense Cloud", link: "https://cloud.typesense.org/" },
];
const libraries = [
  {
    name: "Javascript Client",
    link: "https://github.com/typesense/typesense-js",
  },
  { name: "PHP Client", link: "https://github.com/typesense/typesense-php" },
  { name: "Ruby Client", link: "https://github.com/typesense/typesense-ruby" },
  { name: "Go Client", link: "https://github.com/typesense/typesense-go" },
  {
    name: "Python Client",
    link: "https://github.com/typesense/typesense-python",
  },
  { name: "Dart Client", link: "https://github.com/typesense/typesense-dart" },
  {
    name: ".Net Client",
    link: "https://github.com/DAXGRID/typesense-dotnet",
  },
  { name: "Java Client", link: "https://github.com/typesense/typesense-java" },
  {
    name: "Swift Client",
    link: "https://github.com/typesense/typesense-swift",
  },
  {
    name: "Clojure Client",
    link: "https://github.com/runeanielsen/typesense-clj",
  },
  {
    name: "Laravel Scout Driver",
    link: "https://laravel.com/docs/11.x/scout#typesense",
  },
  {
    name: "Wordpress Plugin",
    link: "https://wordpress.org/plugins/search-with-typesense/?ref=typesense",
  },
  {
    name: "Tooljet Extension",
    link: "https://tooljet.com/?ref=typesense",
  },
  {
    name: "Gatsby Plugin",
    link: "https://github.com/typesense/gatsby-plugin-typesense",
  },
  {
    name: "Instantsearch.js adapter",
    link: "https://github.com/typesense/typesense-instantsearch-adapter",
  },
  {
    name: "Documentation Search",
    link: "https://github.com/typesense/typesense-docsearch.js",
  },
  {
    name: "Docusaurus Search Theme",
    link: "https://github.com/typesense/docusaurus-theme-search-typesense",
  },
  {
    name: "Firebase",
    link: "https://github.com/typesense/firestore-typesense-search",
  },
];

const supportLinks = [
  { name: "Prioritized Support", link: "/support" },
  { name: "FAQs", link: "https://typesense.org/docs/guide/faqs.html" },
  { name: "Slack Community", link: "https://typesense.link/slack-community" },
  { name: "Community Archive", link: "https://threads.typesense.org/" },
  {
    name: "GitHub Issue Tracker",
    link: "https://github.com/search?q=org%3Atypesense++issues&type=issues",
  },
];
</script>

<template>
  <FooterSectionCTA />
  <footer
    class="w-full bg-bg px-16 pt-[67px] text-sm text-text-muted max-[1200px]:px-[--site-padding] max-lg:pt-10 max-md:px-10 max-md:pt-8"
  >
    <div
      class="mb-14 flex justify-between gap-24 max-[1230px]:gap-12 max-lg:mb-12 max-lg:flex-col max-lg:gap-20 max-md:mb-8 max-md:gap-10"
    >
      <div class="flex flex-col justify-between gap-10">
        <div>
          <div class="mb-3 max-lg:mb-4">
            <Logo />
          </div>
          <div class="text-right">
            Open Source Search.
            <br class="max-lg:hidden max-sm:block" />
            Blazing Fast,
            <br class="max-lg:hidden max-sm:block" />
            Developer Friendly,
            <br class="max-lg:hidden max-sm:block" />
            Batteries Included,
            <br class="max-lg:hidden max-sm:block" />
            With a Dash of AI.
          </div>
        </div>
        <div class="text-right">
          <h5>Typesense, Inc.</h5>
          <div class="text-nowrap leading-[1.6]">
            Houston, TX <br />
            <a
              href="mailto:contact@typesense.org"
              target="_blank"
              class="transition-colors duration-200 hover:text-text-primary"
              >contact@typesense.org</a
            >
          </div>
        </div>
      </div>
      <div
        class="flex w-full justify-evenly gap-20 max-[1230px]:gap-10 max-lg:justify-between max-md:flex-col"
      >
        <div>
          <h5>Pages</h5>
          <div class="gap-6 max-md:flex max-md:gap-12 max-sm:gap-6">
            <ul>
              <li v-for="page in pages.slice(0, 3)" :key="page.name">
                <CustomLink
                  :to="page.link"
                  class="relative after:absolute after:bottom-[-1px] after:left-0 after:h-[3px] after:w-0 after:bg-secondary after:transition-all after:duration-200 hover:text-text-primary hover:after:w-full"
                  >{{ page.name }}</CustomLink
                >
              </li>
            </ul>
            <ul class="md:mt-3">
              <li v-for="page in pages.slice(3, undefined)" :key="page.name">
                <CustomLink
                  :to="page.link"
                  class="relative after:absolute after:bottom-[-1px] after:left-0 after:h-[3px] after:w-0 after:bg-secondary after:transition-all after:duration-200 hover:text-text-primary hover:after:w-full"
                  >{{ page.name }}</CustomLink
                >
              </li>
            </ul>
          </div>
        </div>
        <div class="col-span-2">
          <h5>Libraries</h5>
          <div
            class="flex gap-6 text-nowrap max-[1230px]:gap-2.5 max-lg:gap-6 max-md:gap-12 max-sm:gap-6"
          >
            <ul>
              <li
                v-for="item in libraries.slice(undefined, 9)"
                :key="item.name"
              >
                <a
                  :href="item.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="relative after:absolute after:bottom-[-1px] after:left-0 after:h-[3px] after:w-0 after:bg-secondary after:transition-all after:duration-200 hover:text-text-primary hover:after:w-full"
                  >{{ item.name }}</a
                >
              </li>
            </ul>
            <ul>
              <li v-for="item in libraries.slice(9)" :key="item.name">
                <a
                  :href="item.link"
                  target="_blank"
                  class="relative after:absolute after:bottom-[-1px] after:left-0 after:h-[3px] after:w-0 after:bg-secondary after:transition-all after:duration-200 hover:text-text-primary hover:after:w-full"
                  rel="noopener noreferrer"
                  >{{ item.name }}</a
                >
              </li>
            </ul>
          </div>
        </div>
        <div>
          <h5>Support</h5>
          <ul>
            <li v-for="item in supportLinks" :key="item.name">
              <CustomLink
                :to="item.link"
                class="relative after:absolute after:bottom-[-1px] after:left-0 after:h-[3px] after:w-0 after:bg-secondary after:transition-all after:duration-200 hover:text-text-primary hover:after:w-full"
                >{{ item.name }}</CustomLink
              >
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div
      class="flex items-center justify-between gap-8 border-t-2 border-t-muted py-5 max-md:flex-col-reverse"
    >
      <div class="text-sm max-md:text-center">
        Typesense® is a registered trademark of Typesense, Inc.
      </div>

      <div class="mr-2.5 flex gap-2.5">
        <SocialLink :link-to="GITHUB_LINK">
          <Github />
        </SocialLink>
        <SocialLink :link-to="LINKEDIN_LINK">
          <Linkedin />
        </SocialLink>
        <SocialLink :link-to="X_LINK">
          <X />
        </SocialLink>
        <SocialLink :accent="true" :link-to="SLACK_LINK">
          <Slack />
        </SocialLink>
      </div>
    </div>
  </footer>
</template>

<style scoped>
h5 {
  @apply mb-3 text-base font-medium text-text-primary max-md:mb-3;
}
ul {
  @apply flex flex-col gap-3;
}
li {
  min-width: 14ch;
}
</style>
