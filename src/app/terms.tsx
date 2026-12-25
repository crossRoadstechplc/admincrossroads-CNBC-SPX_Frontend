import type { Metadata } from 'expo-router/server';

import { ContactEmail, LegalPage, List, P, Section, TextLink } from '@/components/legal';
import { pageMeta } from '@/components/seo/meta';
import { LEGAL_NAME } from '@/constants/legal';
import { APP_NAME } from '@/constants/theme';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Terms of use',
    description: `The rules for using ${APP_NAME}: accounts, comments, our content and what you can expect from us.`,
    path: '/terms',
  });
}

// No governing law is named on purpose. The company's reviewer must decide on it before release.
export default function TermsScreen() {
  return (
    <LegalPage title="Terms of use" text={`The rules for using ${APP_NAME}, in plain words.`}>
      <Section title="Accepting these terms">
        <P>
          {LEGAL_NAME} runs {APP_NAME}. These terms cover the website and the apps. By using them, you accept these terms. Because{' '}
          {APP_NAME} plays YouTube videos, you also accept the{' '}
          <TextLink href="https://www.youtube.com/t/terms">YouTube Terms of Service</TextLink>.
        </P>
        <P>
          Our <TextLink href="/privacy">Privacy policy</TextLink> explains what we do with personal data.
        </P>
      </Section>

      <Section title="Information only, not advice">
        <P>
          Everything on {APP_NAME} is for information only. It is not financial, investment, tax or legal advice. Prices and rates
          can be late or wrong. Check with your bank or a licensed adviser before you decide anything.
        </P>
        <P>Some content is marked as a sample. It is invented for testing, so do not rely on it.</P>
      </Section>

      <Section title="Your account">
        <List>
          <>Give true details when you create an account.</>
          <>Keep your password safe.</>
          <>You are responsible for what is done with your account.</>
        </List>
      </Section>

      <Section title="Comments">
        <P>Your comments remain yours. By posting one, you allow us to show it on the website and in the apps.</P>
        <P>Do not post:</P>
        <List>
          <>anything illegal, hateful, threatening, sexual or misleading;</>
          <>spam or scams;</>
          <>other people’s private information.</>
        </List>
        <P>
          We may hide or remove comments and suspend accounts. To tell us about a comment, use the Report button below it. You need
          to be logged in for that.
        </P>
      </Section>

      <Section title="Our content">
        <P>
          The content, names and logos on {APP_NAME} belong to us or to their owners. You are welcome to share links. To copy whole
          works, you need permission first.
        </P>
      </Section>

      <Section title="Fair use of the service">
        <P>Do not break or overload the service, and do not collect its content with automated tools (scraping).</P>
      </Section>

      <Section title="Other websites and services">
        <P>{APP_NAME} links to and uses services of others, such as YouTube. We do not control them.</P>
      </Section>

      <Section title="What you can expect from us">
        <P>
          We provide the service as it is. It may change or stop. Nothing in these terms limits rights that the law gives you and
          that cannot be limited.
        </P>
      </Section>

      <Section title="Changes and contact">
        <P>
          We may change these terms. The date at the top of this page shows when we last did. Questions? Write to <ContactEmail />.
        </P>
      </Section>
    </LegalPage>
  );
}
