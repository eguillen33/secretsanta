import { t } from "i18next";
import { MenuItem, SideMenu } from "./SideMenu";
import { CreditsFooter } from "./CreditsFooter";

export type LayoutProps = {
  menuItems: React.ReactNode[];
  children: React.ReactNode;
};

export function Layout({ menuItems, children }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 flex lg:items-center justify-center p-4 lg:overflow-hidden">
        <div className="container mx-auto max-w-5xl">
          <SideMenu>
            {menuItems}
          </SideMenu>

          <div className="my-12 md:my-16 flex flex-col justify-around lg:flex-row gap-12 md:gap-16">
            {children}
          </div>
        </div>
      </div>
      <CreditsFooter/>
    </div>
  );
}
